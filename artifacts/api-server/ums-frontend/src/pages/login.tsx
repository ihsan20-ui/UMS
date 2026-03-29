import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useAuth } from "../hooks/use-auth";
import { motion } from "framer-motion";
import { BookOpen, GraduationCap, Lock, Mail, ArrowRight, Users } from "lucide-react";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});
type LoginFormValues = z.infer<typeof loginSchema>;

export default function Login() {
  const { login } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormValues) => {
    setIsSubmitting(true);
    try { await login(data); } finally { setIsSubmitting(false); }
  };

  return (
    <div className="min-h-screen flex w-full bg-background">
      {/* Left side — Branding */}
      <div className="hidden lg:flex w-1/2 relative bg-primary items-center justify-center overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img
            src={`${import.meta.env.BASE_URL}images/login-bg.png`}
            alt="University Campus"
            className="w-full h-full object-cover opacity-40 mix-blend-overlay"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/80 to-transparent" />
        </div>
        <div className="relative z-10 p-12 text-white max-w-xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="w-16 h-16 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center mb-8 border border-white/20">
              <GraduationCap size={32} className="text-white" />
            </div>
            <h1 className="text-5xl font-display font-bold mb-6 leading-tight">
              Empowering the future of education.
            </h1>
            <p className="text-lg text-blue-100 leading-relaxed">
              Nexus UMS provides a seamless, unified platform for students, professors, and administrators to manage academic journeys with excellence.
            </p>
            <div className="mt-12 flex items-center gap-6 text-sm font-medium text-blue-200">
              <div className="flex items-center gap-2"><BookOpen size={18} /> Manage Courses</div>
              <div className="flex items-center gap-2"><Users size={18} /> Track Progress</div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Right side — Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -z-10" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-400/5 rounded-full blur-3xl -z-10" />

        <motion.div
          className="w-full max-w-md"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
        >
          <div className="mb-10 text-center lg:text-left">
            <div className="inline-flex lg:hidden w-12 h-12 bg-primary/10 rounded-xl items-center justify-center mb-6 text-primary">
              <GraduationCap size={24} />
            </div>
            <h2 className="text-3xl font-display font-bold text-foreground mb-2">Welcome back</h2>
            <p className="text-muted-foreground">Sign in to your Nexus account</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-1">
              <label className="text-sm font-medium text-foreground ml-1">Email address</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-muted-foreground">
                  <Mail size={18} />
                </div>
                <input
                  type="email"
                  {...register("email")}
                  className={`w-full pl-11 pr-4 py-3 bg-background border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all
                    ${errors.email ? "border-destructive" : "border-border focus:border-primary"}`}
                  placeholder="name@university.edu"
                />
              </div>
              {errors.email && <p className="text-sm text-destructive mt-1 ml-1">{errors.email.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-foreground ml-1">Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-muted-foreground">
                  <Lock size={18} />
                </div>
                <input
                  type="password"
                  {...register("password")}
                  className={`w-full pl-11 pr-4 py-3 bg-background border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all
                    ${errors.password ? "border-destructive" : "border-border focus:border-primary"}`}
                  placeholder="••••••••"
                />
              </div>
              {errors.password && <p className="text-sm text-destructive mt-1 ml-1">{errors.password.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 px-4 bg-primary text-primary-foreground font-semibold rounded-xl shadow-lg shadow-primary/25 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 group"
            >
              {isSubmitting ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>Sign In <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" /></>
              )}
            </button>
          </form>

          <div className="mt-8 text-center text-sm text-muted-foreground">
            <p>Admin credentials for testing:</p>
            <p className="font-mono mt-1 text-xs bg-muted p-2 rounded-md">admin@university.edu / admin123</p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}