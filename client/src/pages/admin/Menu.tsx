import { useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { useMenuItems, useCreateMenuItem, useUpdateMenuItem, useDeleteMenuItem } from "@/hooks/use-menu-items";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Plus, Edit2, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const menuItemSchema = z.object({
  name: z.string().min(2, "Name is required"),
  description: z.string().optional(),
  price: z.coerce.number().min(0.01, "Price must be greater than 0"),
  isAvailable: z.boolean().default(true),
});

type MenuItemFormValues = z.infer<typeof menuItemSchema>;

export default function AdminMenu() {
  const { data: menuItems, isLoading } = useMenuItems();
  const createMenu = useCreateMenuItem();
  const updateMenu = useUpdateMenuItem();
  const deleteMenu = useDeleteMenuItem();
  
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const form = useForm<MenuItemFormValues>({
    resolver: zodResolver(menuItemSchema),
    defaultValues: {
      name: "",
      description: "",
      price: 0,
      isAvailable: true,
    },
  });

  const onSubmit = (data: MenuItemFormValues) => {
    // API expects numeric price represented as string for decimal safety, 
    // Drizzle handles numeric via strings. We coerce from form -> number, 
    // but the schema `insertMenuItemSchema` in our hooks takes what z.infer gave us.
    const payload = {
      ...data,
      price: String(data.price),
    };

    if (editingId) {
      updateMenu.mutate({ id: editingId, ...payload }, {
        onSuccess: () => {
          setEditingId(null);
          setIsAddOpen(false);
          form.reset();
        }
      });
    } else {
      createMenu.mutate(payload, {
        onSuccess: () => {
          setIsAddOpen(false);
          form.reset();
        }
      });
    }
  };

  const handleEdit = (item: any) => {
    form.reset({
      name: item.name,
      description: item.description || "",
      price: Number(item.price),
      isAvailable: item.isAvailable,
    });
    setEditingId(item.id);
    setIsAddOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this item?")) {
      deleteMenu.mutate(id);
    }
  };

  const toggleAvailability = (id: number, currentStatus: boolean) => {
    updateMenu.mutate({ id, isAvailable: !currentStatus });
  };

  return (
    <AdminLayout>
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Menu Management</h1>
          <p className="text-muted-foreground mt-1">Add, edit or remove items from today's menu.</p>
        </div>
        
        <Dialog open={isAddOpen} onOpenChange={(open) => {
          setIsAddOpen(open);
          if (!open) { setEditingId(null); form.reset(); }
        }}>
          <DialogTrigger asChild>
            <Button className="rounded-xl shadow-md">
              <Plus className="mr-2 h-4 w-4" /> Add Item
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl">
                {editingId ? "Edit Menu Item" : "Add Menu Item"}
              </DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Item Name</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="price" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Price ($)</FormLabel>
                    <FormControl><Input type="number" step="0.01" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="isAvailable" render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Available Today</FormLabel>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )} />
                <Button type="submit" className="w-full mt-4" disabled={createMenu.isPending || updateMenu.isPending}>
                  {createMenu.isPending || updateMenu.isPending ? "Saving..." : "Save Item"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-card border border-border/50 rounded-2xl shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-secondary/50 hover:bg-secondary/50">
              <TableHead>Item</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={4} className="text-center h-24">Loading menu...</TableCell></TableRow>
            ) : menuItems?.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="text-center h-24 text-muted-foreground">No menu items added yet.</TableCell></TableRow>
            ) : (
              menuItems?.map((item) => (
                <TableRow key={item.id} className="hover:bg-secondary/20">
                  <TableCell>
                    <div className="font-bold text-foreground">{item.name}</div>
                    <div className="text-sm text-muted-foreground max-w-xs truncate">{item.description}</div>
                  </TableCell>
                  <TableCell className="font-semibold text-primary">
                    ${Number(item.price).toFixed(2)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Switch 
                        checked={item.isAvailable} 
                        onCheckedChange={() => toggleAvailability(item.id, item.isAvailable)} 
                        disabled={updateMenu.isPending}
                      />
                      <span className="text-sm text-muted-foreground">{item.isAvailable ? 'Available' : 'Hidden'}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(item)} className="text-blue-500 hover:text-blue-600 hover:bg-blue-50">
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(item.id)} className="text-red-500 hover:text-red-600 hover:bg-red-50 ml-1">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </AdminLayout>
  );
}
