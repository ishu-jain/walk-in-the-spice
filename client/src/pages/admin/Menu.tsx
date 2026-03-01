import { useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { useMenuItems, useCreateMenuItem, useUpdateMenuItem, useDeleteMenuItem, useAllDailyMenuEntries, useCreateDailyMenuItem, useUpdateDailyMenuItem, useDeleteDailyMenuItem } from "@/hooks/use-menu-items";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Edit2, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { MenuItem, DailyMenuItem } from "@shared/schema";

// ─── Master Menu Items ────────────────────────────────────────────────────────

const menuItemSchema = z.object({
  name: z.string().min(1, "Name is required"),
  category: z.string().optional(),
  defaultPrice: z.coerce.number().min(0.01, "Price required"),
  active: z.boolean().default(true),
});

function MenuItemsTab() {
  const { data: items, isLoading } = useMenuItems();
  const create = useCreateMenuItem();
  const update = useUpdateMenuItem();
  const remove = useDeleteMenuItem();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);

  const form = useForm({ resolver: zodResolver(menuItemSchema), defaultValues: { name: "", category: "", defaultPrice: 0, active: true } });

  const onSubmit = (data: z.infer<typeof menuItemSchema>) => {
    const payload = { ...data, category: data.category || undefined };
    if (editing) {
      update.mutate({ id: editing.id, ...payload }, { onSuccess: () => { setOpen(false); setEditing(null); form.reset(); } });
    } else {
      create.mutate(payload as any, { onSuccess: () => { setOpen(false); form.reset(); } });
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <p className="text-muted-foreground text-sm">Master list of all items you can offer.</p>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setEditing(null); form.reset(); } }}>
          <DialogTrigger asChild>
            <Button className="rounded-xl" data-testid="button-add-menu-item"><Plus className="mr-2 h-4 w-4" />Add Item</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader><DialogTitle>{editing ? "Edit Item" : "Add Menu Item"}</DialogTitle></DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-2">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem><FormLabel>Item Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="category" render={({ field }) => (
                  <FormItem><FormLabel>Category (Optional)</FormLabel><FormControl><Input placeholder="e.g. Curries, Rice, Sides" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="defaultPrice" render={({ field }) => (
                  <FormItem><FormLabel>Default Price ($)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="active" render={({ field }) => (
                  <FormItem className="flex items-center justify-between border rounded-lg p-3">
                    <FormLabel className="mb-0">Active</FormLabel>
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )} />
                <Button type="submit" className="w-full" disabled={create.isPending || update.isPending}>
                  {create.isPending || update.isPending ? "Saving…" : "Save"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>
      <div className="bg-card border border-border/50 rounded-2xl overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-secondary/50">
              <TableHead>Name</TableHead><TableHead>Category</TableHead><TableHead>Default Price</TableHead><TableHead>Active</TableHead><TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} className="text-center h-24 text-muted-foreground">Loading…</TableCell></TableRow>
            ) : !items?.length ? (
              <TableRow><TableCell colSpan={5} className="text-center h-24 text-muted-foreground">No items yet.</TableCell></TableRow>
            ) : items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-semibold">{item.name}</TableCell>
                <TableCell>{item.category ? <Badge variant="secondary">{item.category}</Badge> : <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell className="font-medium text-primary">${Number(item.defaultPrice).toFixed(2)}</TableCell>
                <TableCell><Badge variant={item.active ? "default" : "secondary"}>{item.active ? "Active" : "Inactive"}</Badge></TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" onClick={() => { form.reset({ name: item.name, category: item.category || "", defaultPrice: item.defaultPrice, active: item.active }); setEditing(item); setOpen(true); }}>
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="text-destructive" onClick={() => { if (confirm("Delete this item?")) remove.mutate(item.id); }}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

// ─── Daily Menu ───────────────────────────────────────────────────────────────

const dailyMenuSchema = z.object({
  menuItemId: z.string().min(1, "Select an item"),
  menuDate: z.string().min(1, "Date required"),
  priceToday: z.coerce.number().min(0.01, "Price required"),
  available: z.boolean().default(true),
  orderingEnabled: z.boolean().default(true),
  maxQty: z.coerce.number().nullable().optional(),
});

function DailyMenuTab() {
  const { data: entries, isLoading } = useAllDailyMenuEntries();
  const { data: menuItems } = useMenuItems();
  const create = useCreateDailyMenuItem();
  const update = useUpdateDailyMenuItem();
  const remove = useDeleteDailyMenuItem();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<DailyMenuItem | null>(null);

  const today = new Date().toISOString().split("T")[0];

  const form = useForm({
    resolver: zodResolver(dailyMenuSchema),
    defaultValues: { menuItemId: "", menuDate: today, priceToday: 0, available: true, orderingEnabled: true, maxQty: null as number | null },
  });

  const onSubmit = (data: z.infer<typeof dailyMenuSchema>) => {
    const payload = { ...data, maxQty: data.maxQty || null };
    if (editing) {
      update.mutate({ id: editing.id, priceToday: payload.priceToday, available: payload.available, orderingEnabled: payload.orderingEnabled, maxQty: payload.maxQty }, {
        onSuccess: () => { setOpen(false); setEditing(null); form.reset(); },
      });
    } else {
      create.mutate(payload as any, { onSuccess: () => { setOpen(false); form.reset(); } });
    }
  };

  const grouped = entries?.reduce((acc: Record<string, DailyMenuItem[]>, e) => {
    const d = e.menuDate || "Unknown";
    if (!acc[d]) acc[d] = [];
    acc[d].push(e);
    return acc;
  }, {}) ?? {};

  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <p className="text-muted-foreground text-sm">Manage which items are available on each day.</p>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setEditing(null); form.reset({ menuDate: today }); } }}>
          <DialogTrigger asChild>
            <Button className="rounded-xl" data-testid="button-add-daily-item"><Plus className="mr-2 h-4 w-4" />Add to Daily Menu</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader><DialogTitle>{editing ? "Edit Daily Entry" : "Add to Daily Menu"}</DialogTitle></DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-2">
                {!editing && (
                  <FormField control={form.control} name="menuItemId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Menu Item</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Select item" /></SelectTrigger></FormControl>
                        <SelectContent>
                          {menuItems?.filter(i => i.active).map(i => (
                            <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                )}
                {!editing && (
                  <FormField control={form.control} name="menuDate" render={({ field }) => (
                    <FormItem><FormLabel>Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                )}
                <FormField control={form.control} name="priceToday" render={({ field }) => (
                  <FormItem><FormLabel>Price Today ($)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="maxQty" render={({ field }) => (
                  <FormItem><FormLabel>Max Quantity (leave blank for unlimited)</FormLabel><FormControl><Input type="number" placeholder="Unlimited" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === "" ? null : Number(e.target.value))} /></FormControl></FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="available" render={({ field }) => (
                    <FormItem className="flex items-center justify-between border rounded-lg p-3">
                      <FormLabel className="mb-0 text-sm">Available</FormLabel>
                      <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="orderingEnabled" render={({ field }) => (
                    <FormItem className="flex items-center justify-between border rounded-lg p-3">
                      <FormLabel className="mb-0 text-sm">Ordering On</FormLabel>
                      <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                    </FormItem>
                  )} />
                </div>
                <Button type="submit" className="w-full" disabled={create.isPending || update.isPending}>
                  {create.isPending || update.isPending ? "Saving…" : "Save"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-center py-16 text-muted-foreground">Loading…</div>
      ) : sortedDates.length === 0 ? (
        <div className="text-center py-16 bg-card rounded-2xl border border-border/50 text-muted-foreground">No daily menu entries yet.</div>
      ) : sortedDates.map(date => (
        <div key={date} className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <h3 className="font-display font-bold text-lg">{new Date(date + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</h3>
            {date === today && <Badge className="bg-primary/10 text-primary border-primary/20">Today</Badge>}
          </div>
          <div className="bg-card border border-border/50 rounded-2xl overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/50">
                  <TableHead>Item</TableHead><TableHead>Price</TableHead><TableHead>Max Qty</TableHead><TableHead>Available</TableHead><TableHead>Ordering</TableHead><TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {grouped[date].map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-semibold">{entry.menuItemName}</TableCell>
                    <TableCell className="text-primary font-medium">${Number(entry.priceToday).toFixed(2)}</TableCell>
                    <TableCell>{entry.maxQty ?? <span className="text-muted-foreground">∞</span>}</TableCell>
                    <TableCell>
                      <Switch checked={entry.available} onCheckedChange={(v) => update.mutate({ id: entry.id, available: v })} disabled={update.isPending} />
                    </TableCell>
                    <TableCell>
                      <Switch checked={entry.orderingEnabled} onCheckedChange={(v) => update.mutate({ id: entry.id, orderingEnabled: v })} disabled={update.isPending} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => {
                        form.reset({ menuDate: entry.menuDate, priceToday: entry.priceToday, available: entry.available, orderingEnabled: entry.orderingEnabled, maxQty: entry.maxQty });
                        setEditing(entry); setOpen(true);
                      }}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive" onClick={() => { if (confirm("Remove from daily menu?")) remove.mutate(entry.id); }}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AdminMenu() {
  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold">Menu Management</h1>
        <p className="text-muted-foreground mt-1">Manage your master item list and daily menu.</p>
      </div>
      <Tabs defaultValue="daily">
        <TabsList className="mb-6">
          <TabsTrigger value="daily">Daily Menu</TabsTrigger>
          <TabsTrigger value="items">Menu Items</TabsTrigger>
        </TabsList>
        <TabsContent value="daily"><DailyMenuTab /></TabsContent>
        <TabsContent value="items"><MenuItemsTab /></TabsContent>
      </Tabs>
    </AdminLayout>
  );
}
