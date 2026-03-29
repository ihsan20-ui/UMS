import { useAuth } from "../hooks/use-auth";
import { AppLayout } from "../components/layout/AppLayout";
import { useUpdateUser } from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useToast } from "../hooks/use-toast";
import { getInitials } from "../lib/utils";
import { Save, UserCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

const profileSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().optional().or(z.literal("")),
});

export default function Profile() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const updateMutation = useUpdateUser({
    mutation: {
      onSuccess: () => {
        toast({ title: "Profile updated successfully" });
        queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      },
      onError: (err: any) => {
        toast({ title: "Update failed", description: err.message, variant: "destructive" });
      },
    },
  });

  const { register, handleSubmit, formState: { isDirty } } = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name || "", email: user?.email || "", password: "" },
  });

  const onSubmit = (data: z.infer<typeof profileSchema>) => {
    if (!user) return;
    const updateData = { ...data };
    if (!updateData.password) delete updateData.password;
    updateMutation.mutate({ id: user.id, data: updateData });
  };

  if (!user) return null;

  return (
    <AppLayout title="Account Profile">
      <div className="max-w-2xl mx-auto">
        <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
          {/* Profile Header */}
          <div className="bg-primary p-8 flex flex-col items-center justify-center text-primary-foreground relative">
            <div className="absolute inset-0 opacity-10 mix-blend-overlay" />
            <div className="w-24 h-24 bg-white text-primary rounded-full flex items-center justify-center text-3xl font-display font-bold shadow-xl border-4 border-white/20 relative z-10 mb-4">
              {getInitials(user.name)}
            </div>
            <h2 className="text-2xl font-bold relative z-10">{user.name}</h2>
            <p className="text-primary-foreground/80 capitalize font-medium relative z-10">{user.role}</p>
          </div>

          <div className="p-8">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid sm:grid-cols-2 gap-6">
                <div>
                  <label className="text-sm font-medium mb-1 block">Full Name</label>
                  <input {...register("name")} className="w-full p-3 border rounded-xl bg-background focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Email Address</label>
                  <input type="email" {...register("email")} className="w-full p-3 border rounded-xl bg-background focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
                </div>
              </div>

              <div className="pt-6 border-t border-border">
                <h3 className="font-medium text-foreground mb-4">Security</h3>
                <div>
                  <label className="text-sm font-medium mb-1 block">New Password</label>
                  <input
                    type="password"
                    {...register("password")}
                    placeholder="Leave blank to keep current password"
                    className="w-full p-3 border rounded-xl bg-background focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="pt-6 border-t border-border bg-muted/20 -mx-8 -mb-8 p-8 mt-2">
                <h3 className="font-medium text-foreground mb-4 flex items-center gap-2">
                  <UserCircle size={18} /> Institutional Details
                </h3>
                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground block mb-1">Account Role</span>
                    <span className="font-medium capitalize">{user.role}</span>
                  </div>
                  {user.studentId && (
                    <div>
                      <span className="text-muted-foreground block mb-1">Student ID</span>
                      <span className="font-mono bg-background px-2 py-1 border rounded">{user.studentId}</span>
                    </div>
                  )}
                  {user.department && (
                    <div>
                      <span className="text-muted-foreground block mb-1">Department</span>
                      <span className="font-medium">{user.department}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="fixed sm:static bottom-0 left-0 right-0 p-4 sm:p-0 bg-card sm:bg-transparent border-t sm:border-0 border-border mt-8 flex justify-end z-20">
                <button
                  type="submit"
                  disabled={!isDirty || updateMutation.isPending}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-medium shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                >
                  <Save size={18} />
                  {updateMutation.isPending ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}