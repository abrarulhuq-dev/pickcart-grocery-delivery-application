import { useState } from "react";
import { BikeIcon } from "lucide-react";
import { heroSectionData } from "../../assets/assets";
import Logo from "../../components/Global/logo";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault();
  };

  return (
    <div className="min-h-screen flex items-center px-4 py-12 bg-app-cream">
      <div className="w-full max-w-md mx-auto">
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-app-border shadow-md p-8 space-y-5"
        >
          <div className="flex-center">
            <Logo LogoclassName="w-5 h-5" />
          </div>
          <div className="text-center mb-8">
            <h1 className="text-2xl font-semibold text-app-green mb-2">
              Hi Admin, Welcome Back!
            </h1>
            <p className="text-sm text-app-text-light">
              Signin to manage your account
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-app-green mb-1.5">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border not-focus:border-app-border text-sm transition-colors"
              placeholder="admin@example.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-app-green mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border not-focus:border-app-border text-sm transition-colors"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-app-primary text-white font-semibold rounded-xl hover:bg-app-primary-dark transition-colors disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}
