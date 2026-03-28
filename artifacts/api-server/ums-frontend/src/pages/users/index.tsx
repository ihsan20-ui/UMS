import { useState } from "react";
import { useGetUsers, useCreateUser, useDeleteUser, getGetUsersQueryKey, type CreateUserRequest } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Dialog } from "@/components/ui/dialog";
import { PageLoader } from "@/components/ui/spinner";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Plus, Trash2, Search, Filter } from "lucide-react";
import { formatDate } from "@/lib/utils";

const userSchema = z.object({
  name: z.string().min(2, "Name required"),
  email: z.string().email("Valid email required"),
  password: z.string().min(6, "Min 6 characters"),
  role: z.enum(["student", "professor"]),
  studentId: z.string().optional().nullable(),
  department: z.string().optional().nullable(),
});

export default function Users() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [roleFilter, setRoleFilter] = useState<'all'|'student'|'professor'>('all');
  const [search, setSearch] = useState('');

  const { data: users, isLoading } = useGetUsers();

  const createMutation = useCreateUser({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetUsersQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetUsersQueryKey({ role: 'student' }) });
        queryClient.invalidateQueries({ queryKey: getGetUsersQueryKey({ role: 'professor' }) });
        setIsAddOpen(false);
        toast({ title: "User created successfully" });
        reset();
      },
      onError: (err: any) => toast({ title: "Error creating user", description: err.message, variant: "destructive" })
    }
  });

  const deleteMutation = useDeleteUser({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetUsersQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetUsersQueryKey({ role: 'student' }) });
        queryClient.invalidateQueries({ queryKey: getGetUsersQueryKey({ role: 'professor' }) });
        toast({ title: "User deleted" });
      }
    }
  });

  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm<z.infer<typeof userSchema>>({
    resolver: zodResolver(userSchema),
    defaultValues: { role: 'student' }
  });

  const selectedRole = watch("role");

  if (user?.role !== 'admin') {
    return <AppLayout title="Unauthorized"><div>Access denied. Admins only.</div></AppLayout>;
  }

  const filteredUsers = users?.filter(u => 
    (roleFilter === 'all' || u.role === roleFilter) &&
    (u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase()))
  ) || [];

  if (isLoading) return <AppLayout title="User Management"><PageLoader /></AppLayout>;

  return (
    <AppLayout title="User Management">
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden flex flex-col h-[calc(100vh-140px)]">
        {/* Toolbar */}
        <div className="p-4 border-b border-border flex flex-col sm:flex-row justify-between gap-4 items-center bg-muted/20">
          <div className="flex gap-4 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
              <input 
                type="text" 
                placeholder="Search users..." 
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border rounded-xl bg-background text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
            <select 
              value={roleFilter} 
              onChange={e => setRoleFilter(e.target.value as any)}
              className="px-4 py-2 border rounded-xl bg-background text-sm cursor-pointer"
            >
              <option value="all">All Roles</option>
              <option value="student">Students</option>
              <option value="professor">Professors</option>
              <option value="admin">Admins</option>
            </select>
          </div>
          <button 
            onClick={() => setIsAddOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground font-medium rounded-xl hover:bg-primary/90 transition-colors shadow-sm w-full sm:w-auto justify-center"
          >
            <Plus size={18} /> Add User
          </button>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted text-muted-foreground font-medium sticky top-0 z-10">
              <tr>
                <th className="px-6 py-3 border-b border-border">Name</th>
                <th className="px-6 py-3 border-b border-border hidden sm:table-cell">Role</th>
                <th className="px-6 py-3 border-b border-border hidden md:table-cell">Details</th>
                <th className="px-6 py-3 border-b border-border hidden lg:table-cell">Joined</th>
                <th className="px-6 py-3 border-b border-border text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredUsers.map(u => (
                <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-6 py-4">
                    <p className="font-medium text-foreground">{u.name}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </td>
                  <td className="px-6 py-4 hidden sm:table-cell">
                    <span className={`inline-flex px-2 py-1 rounded text-xs font-medium capitalize
                      ${u.role === 'admin' ? 'bg-purple-100 text-purple-800' : 
                        u.role === 'professor' ? 'bg-blue-100 text-blue-800' : 
                        'bg-green-100 text-green-800'}`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 hidden md:table-cell text-muted-foreground">
                    {u.role === 'student' && u.studentId ? `ID: ${u.studentId}` : 
                     u.role === 'professor' && u.department ? `Dept: ${u.department}` : '-'}
                  </td>
                  <td className="px-6 py-4 hidden lg:table-cell text-muted-foreground">
                    {formatDate(u.createdAt)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {u.id !== user.id && u.role !== 'admin' && (
                      <button 
                        onClick={() => { if(confirm("Delete this user?")) deleteMutation.mutate({id: u.id})}}
                        className="p-2 text-muted-foreground hover:bg-destructive hover:text-white rounded-lg transition-colors inline-flex"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredUsers.length === 0 && (
            <div className="p-12 text-center text-muted-foreground">No users match your filters.</div>
          )}
        </div>
      </div>

      <Dialog isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Create New User">
        <form onSubmit={handleSubmit(d => createMutation.mutate({data: d as CreateUserRequest}))} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Full Name</label>
              <input {...register("name")} className="w-full p-2.5 border rounded-xl bg-background" />
              {errors.name && <p className="text-xs text-destructive mt-1">{errors.name.message}</p>}
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Role</label>
              <select {...register("role")} className="w-full p-2.5 border rounded-xl bg-background">
                <option value="student">Student</option>
                <option value="professor">Professor</option>
              </select>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Email</label>
              <input type="email" {...register("email")} className="w-full p-2.5 border rounded-xl bg-background" />
              {errors.email && <p className="text-xs text-destructive mt-1">{errors.email.message}</p>}
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Temporary Password</label>
              <input type="password" {...register("password")} className="w-full p-2.5 border rounded-xl bg-background" />
              {errors.password && <p className="text-xs text-destructive mt-1">{errors.password.message}</p>}
            </div>
          </div>

          {selectedRole === 'student' && (
            <div>
              <label className="text-sm font-medium mb-1 block">Student ID <span className="text-muted-foreground font-normal">(Optional)</span></label>
              <input {...register("studentId")} className="w-full p-2.5 border rounded-xl bg-background" />
            </div>
          )}

          {selectedRole === 'professor' && (
            <div>
              <label className="text-sm font-medium mb-1 block">Department <span className="text-muted-foreground font-normal">(Optional)</span></label>
              <input {...register("department")} className="w-full p-2.5 border rounded-xl bg-background" />
            </div>
          )}

          <div className="pt-4 flex justify-end gap-3 border-t mt-6">
             <button type="submit" disabled={createMutation.isPending} className="px-6 py-2 bg-primary text-white rounded-xl font-medium w-full sm:w-auto">
              {createMutation.isPending ? "Creating..." : "Create Account"}
            </button>
          </div>
        </form>
      </Dialog>
    </AppLayout>
  );
}
