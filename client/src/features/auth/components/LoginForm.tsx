import { useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff, Mail, Lock } from "lucide-react";
import { BRAND } from "../hooks/brandColor";
import Logo from "../../../components/Global/logo";
import { getPasswordStrength } from "../utils/getPSV";
import { useAuth } from "../../../hooks/useAuth";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { GoogleSignInButton } from "../hooks/googleAuthButton";

function GoogleIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1A6.99 6.99 0 0 1 5.47 12c0-.73.13-1.44.36-2.1V7.07H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.83z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.83C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}

export default function LoginForm() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [show, setShow] = useState(false);
  const [signUp, setSignUp] = useState(false);
  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const strength = getPasswordStrength(password);

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>,
    type: string,
  ) => {
    e.preventDefault();

    if (type === "register") {
      const response = await register(name, email, password);

      if (response.status === "success") {
        // Handle successful login
        toast.success(response.message);
        navigate("/");
      } else {
        // Handle login error
        toast.error(response.message);
      }
      return;
    } else if (type === "login") {
      const response = await login(email, password);

      if (response.status === "success") {
        // Handle successful login
        toast.success(response.message);
        navigate("/");
      } else {
        // Handle login error
        toast.error(response.message);
      }
      return;
    }
  };

  return (
    <>
      {signUp ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-md rounded-3xl bg-white/70 backdrop-blur-2xl border border-white/80 shadow-[0_30px_80px_-30px_rgba(15,23,42,0.25)] p-8 sm:p-10"
        >
          <div className=" mb-8 lg:hidden">
            <Logo LogoclassName="w-5 h-5" />
          </div>

          <h1 className="text-3xl sm:text-[34px] font-bold tracking-tight text-[#0F172A] leading-tight">
            Welcome! To Pickcart
          </h1>
          <p className="text-sm text-slate-500 mt-2">
            Create an account to shop fresh, the simple way.
          </p>

          <form
            className="mt-8 space-y-4"
            onSubmit={(e) => handleSubmit(e, "register")}
          >
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Name
              </label>
              <div className="relative mt-1.5">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="John Doe"
                  onChange={(e) => setName(e.target.value)}
                  value={name}
                  required
                  className="w-full h-12 pl-11 pr-4 rounded-2xl bg-white/80 border border-slate-200 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition focus:border-[#22C55E] focus:ring-4 focus:ring-[#22C55E]/15"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">
                Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  placeholder="you@pickcart.com"
                  onChange={(e) => setEmail(e.target.value)}
                  value={email}
                  required
                  className="w-full h-12 pl-11 pr-4 rounded-2xl bg-white/80 border border-slate-200 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition focus:border-[#22C55E] focus:ring-4 focus:ring-[#22C55E]/15"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Password
                </label>
              </div>
              <div className="relative mt-1.5">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type={show ? "text" : "password"}
                  placeholder="••••••••"
                  onChange={(e) => setPassword(e.target.value)}
                  value={password}
                  required
                  className="w-full h-12 pl-11 pr-11 rounded-2xl bg-white/80 border border-slate-200 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition focus:border-[#22C55E] focus:ring-4 focus:ring-[#22C55E]/15"
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                >
                  {show ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {password && (
              <div className="mt-3 w-full">
                <div className="flex gap-1 mt-2">
                  {[1, 2, 3, 4].map((level) => (
                    <div
                      key={level}
                      className={`h-1 flex-1 rounded transition-all duration-300 ${
                        level <= strength.level ? strength.color : "bg-gray-200"
                      }`}
                    />
                  ))}
                </div>
                <p className="text-sm font-medium">
                  <span
                    className={
                      strength.level === 1
                        ? "text-red-500"
                        : strength.level === 2
                          ? "text-orange-500"
                          : strength.level === 3
                            ? "text-yellow-500"
                            : "text-green-500"
                    }
                  >
                    {strength.label}
                  </span>
                </p>
              </div>
            )}

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.985 }}
              type="submit"
              className="relative w-full h-12 rounded-2xl text-white font-semibold text-sm overflow-hidden group"
              style={{
                background: `linear-gradient(135deg, ${BRAND.green} 0%, #16a34a 50%, ${BRAND.blue} 130%)`,
                boxShadow: `0 14px 30px -10px ${BRAND.green}80`,
              }}
            >
              <span className="relative flex items-center justify-center gap-2">
                Sign Up
                {/* <Bike className="w-4 h-4" /> */}
              </span>
              <span className="absolute inset-0 bg-white/20 translate-x-[-120%] group-hover:translate-x-[120%] transition-transform duration-700" />
            </motion.button>
          </form>

          <div className="relative my-6 flex items-center">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              or
            </span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <button
            onClick={GoogleSignInButton}
            type="button"
            className="w-full h-12 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition flex items-center justify-center gap-3 text-sm font-semibold text-[#0F172A]"
          >
            <GoogleIcon />
            Continue with Google
          </button>

          <p className="text-center text-sm text-slate-500 mt-6">
            Already part of the PickCart?{" "}
            <span
              className="font-semibold text-[#22C55E] hover:underline cursor-pointer"
              onClick={() => setSignUp(false)}
            >
              Login
            </span>
          </p>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-md rounded-3xl bg-white/70 backdrop-blur-2xl border border-white/80 shadow-[0_30px_80px_-30px_rgba(15,23,42,0.25)] p-8 sm:p-10"
        >
          <div className=" mb-8 lg:hidden">
            <Logo LogoclassName="w-5 h-5" />
          </div>

          <h1 className="text-3xl sm:text-[34px] font-bold tracking-tight text-[#0F172A] leading-tight">
            Welcome Back
          </h1>
          <p className="text-sm text-slate-500 mt-2">
            Sign in to track your fresh deliveries in real time.
          </p>

          <form
            className="mt-8 space-y-4"
            onSubmit={(event) => handleSubmit(event, "login")}
          >
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  onChange={(e) => setEmail(e.target.value)}
                  value={email}
                  required
                  placeholder="you@pickcart.com"
                  className="w-full h-12 pl-11 pr-4 rounded-2xl bg-white/80 border border-slate-200 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition focus:border-[#22C55E] focus:ring-4 focus:ring-[#22C55E]/15"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Password
                </label>
                {/* <a className="text-xs font-semibold text-[#2563EB] hover:underline" href="#">
              Forgot Password?
            </a> */}
              </div>
              <div className="relative mt-1.5">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type={show ? "text" : "password"}
                  placeholder="••••••••"
                  onChange={(e) => setPassword(e.target.value)}
                  value={password}
                  required
                  className="w-full h-12 pl-11 pr-11 rounded-2xl bg-white/80 border border-slate-200 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition focus:border-[#22C55E] focus:ring-4 focus:ring-[#22C55E]/15"
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                >
                  {show ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.985 }}
              type="submit"
              className="relative w-full h-12 rounded-2xl text-white font-semibold text-sm overflow-hidden group"
              style={{
                background: `linear-gradient(135deg, ${BRAND.green} 0%, #16a34a 50%, ${BRAND.blue} 130%)`,
                boxShadow: `0 14px 30px -10px ${BRAND.green}80`,
              }}
            >
              <span className="relative flex items-center justify-center gap-2">
                Login
                {/* <Bike className="w-4 h-4" /> */}
              </span>
              <span className="absolute inset-0 bg-white/20 translate-x-[-120%] group-hover:translate-x-[120%] transition-transform duration-700" />
            </motion.button>
          </form>

          <div className="relative my-6 flex items-center">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              or
            </span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <button
            type="button"
            className="w-full h-12 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition flex items-center justify-center gap-3 text-sm font-semibold text-[#0F172A]"
          >
            <GoogleIcon />
            Continue with Google
          </button>

          <p className="text-center text-sm text-slate-500 mt-6">
            New to PickCart?{" "}
            <span
              className="font-semibold text-app-primary hover:underline cursor-pointer"
              onClick={() => setSignUp(true)}
            >
              Create Account
            </span>
          </p>
        </motion.div>
      )}
    </>
  );
}
