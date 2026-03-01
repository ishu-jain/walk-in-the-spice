import { AdminLayout } from "@/components/layout/AdminLayout";
import { useCustomers } from "@/hooks/use-customers";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Users } from "lucide-react";

export default function AdminCustomers() {
  const { data: customers, isLoading } = useCustomers();

  return (
    <AdminLayout>
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-display font-bold">Customers</h1>
          <p className="text-muted-foreground mt-1">
            {customers ? `${customers.length} customer${customers.length !== 1 ? "s" : ""} total` : "Your customer database."}
          </p>
        </div>
        <div className="bg-primary/10 rounded-xl p-3">
          <Users className="h-6 w-6 text-primary" />
        </div>
      </div>

      <div className="bg-card border border-border/50 rounded-2xl shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-secondary/50">
              <TableHead>Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Total Orders</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              [1, 2, 3, 4, 5].map(i => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-12" /></TableCell>
                </TableRow>
              ))
            ) : !customers?.length ? (
              <TableRow>
                <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                  No customers yet. They'll appear here after the first order is placed.
                </TableCell>
              </TableRow>
            ) : customers.map((customer) => (
              <TableRow key={customer.id} data-testid={`row-customer-${customer.id}`}>
                <TableCell className="font-semibold">{customer.name}</TableCell>
                <TableCell className="text-muted-foreground">{customer.mobileRaw}</TableCell>
                <TableCell className="text-muted-foreground">{customer.email || <span className="text-border">—</span>}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{customer.totalOrders ?? 0} orders</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </AdminLayout>
  );
}
