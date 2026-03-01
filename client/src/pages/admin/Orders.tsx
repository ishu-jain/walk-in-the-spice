import { useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { useOrders, useUpdateOrder } from "@/hooks/use-orders";
import { format } from "date-fns";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Calendar, Package } from "lucide-react";
import type { Order } from "@shared/schema";

const STATUS_STYLES: Record<string, string> = {
  Pending: "bg-yellow-100 text-yellow-800 border-yellow-200",
  Confirmed: "bg-blue-100 text-blue-800 border-blue-200",
  Preparing: "bg-purple-100 text-purple-800 border-purple-200",
  Ready: "bg-green-100 text-green-800 border-green-200",
  Delivered: "bg-gray-100 text-gray-800 border-gray-200",
  Cancelled: "bg-red-100 text-red-800 border-red-200",
};

const STATUS_OPTIONS = ["Pending", "Confirmed", "Preparing", "Ready", "Delivered", "Cancelled"];

export default function AdminOrders() {
  const today = new Date().toISOString().split("T")[0];
  const [dateFilter, setDateFilter] = useState(today);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const { data: orders, isLoading } = useOrders(dateFilter || undefined);
  const updateOrder = useUpdateOrder();

  const todayCount = orders?.filter(o => o.status !== "Cancelled").length ?? 0;
  const pendingCount = orders?.filter(o => o.status === "Pending").length ?? 0;
  const totalRevenue = orders?.filter(o => o.status !== "Cancelled").reduce((s, o) => s + Number(o.total), 0) ?? 0;

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold">Orders</h1>
        <p className="text-muted-foreground mt-1">Track and manage incoming orders.</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: "Orders", value: todayCount, icon: Package },
          { label: "Pending", value: pendingCount, icon: Calendar },
          { label: "Revenue", value: `£${totalRevenue.toFixed(2)}`, icon: Package },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="bg-card border border-border/50 rounded-2xl p-5">
            <p className="text-sm text-muted-foreground mb-1">{label}</p>
            <p className="text-2xl font-display font-bold">{value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <Input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-44 rounded-xl h-9"
            data-testid="input-date-filter"
          />
        </div>
        {dateFilter !== today && (
          <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setDateFilter(today)}>
            Today
          </Button>
        )}
      </div>

      {/* Table */}
      <div className="bg-card border border-border/50 rounded-2xl overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-secondary/50">
              <TableHead>Order #</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Time</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              [1, 2, 3].map(i => (
                <TableRow key={i}>
                  {[1,2,3,4,5,6,7,8].map(j => <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>)}
                </TableRow>
              ))
            ) : !orders?.length ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                  No orders for {dateFilter === today ? "today" : dateFilter}.
                </TableCell>
              </TableRow>
            ) : orders.map((order) => (
              <TableRow key={order.id} data-testid={`row-order-${order.id}`} className="hover:bg-secondary/20">
                <TableCell className="font-bold text-primary">#{order.orderNumber ?? "—"}</TableCell>
                <TableCell>
                  <div className="font-medium">{order.customer?.name ?? "—"}</div>
                  <div className="text-xs text-muted-foreground">{order.customer?.mobileRaw}</div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{order.orderType}</Badge>
                  {order.orderType === "Delivery" && order.deliveryPostcode && (
                    <div className="text-xs text-muted-foreground mt-1">{order.deliveryPostcode}</div>
                  )}
                </TableCell>
                <TableCell className="text-sm">{order.items.length} item{order.items.length !== 1 ? "s" : ""}</TableCell>
                <TableCell className="font-semibold">£{Number(order.total).toFixed(2)}</TableCell>
                <TableCell>
                  <Select
                    value={order.status}
                    onValueChange={(status) => updateOrder.mutate({ id: order.id, status })}
                    disabled={updateOrder.isPending}
                  >
                    <SelectTrigger className={`h-8 text-xs font-medium border rounded-lg w-32 ${STATUS_STYLES[order.status] ?? ""}`} data-testid={`select-status-${order.id}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {order.createdAt ? format(new Date(order.createdAt), "HH:mm") : "—"}
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="sm" className="rounded-lg text-xs" onClick={() => setSelectedOrder(order)}>
                    View
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Order Detail Dialog */}
      <Dialog open={!!selectedOrder} onOpenChange={(o) => { if (!o) setSelectedOrder(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              Order #{selectedOrder?.orderNumber} — {selectedOrder?.customer?.name}
            </DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-muted-foreground">Type:</span> <strong>{selectedOrder.orderType}</strong></div>
                <div><span className="text-muted-foreground">Status:</span> <strong>{selectedOrder.status}</strong></div>
                <div><span className="text-muted-foreground">Phone:</span> {selectedOrder.customer?.mobileRaw}</div>
                {selectedOrder.customer?.email && <div><span className="text-muted-foreground">Email:</span> {selectedOrder.customer.email}</div>}
                {selectedOrder.deliveryAddress && <div className="col-span-2"><span className="text-muted-foreground">Address:</span> {selectedOrder.deliveryAddress}, {selectedOrder.deliveryPostcode}</div>}
                {selectedOrder.notes && <div className="col-span-2"><span className="text-muted-foreground">Notes:</span> {selectedOrder.notes}</div>}
              </div>
              <Separator />
              <div className="space-y-2">
                {selectedOrder.items.map((item) => (
                  <div key={item.id} className="flex justify-between text-sm">
                    <span>{item.quantity}× {item.menuItemName}</span>
                    <span className="font-medium">£{Number(item.lineItemTotal).toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <Separator />
              <div className="space-y-1 text-sm">
                {Number(selectedOrder.deliveryFee) > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Delivery fee</span><span>£{Number(selectedOrder.deliveryFee).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-base">
                  <span>Total</span><span className="text-primary">£{Number(selectedOrder.total).toFixed(2)}</span>
                </div>
              </div>
              <div className="pt-2">
                <Select
                  value={selectedOrder.status}
                  onValueChange={(status) => {
                    updateOrder.mutate({ id: selectedOrder.id, status });
                    setSelectedOrder({ ...selectedOrder, status });
                  }}
                >
                  <SelectTrigger className="w-full rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
