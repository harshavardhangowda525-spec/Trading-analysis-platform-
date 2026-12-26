import { Logo } from "@/components/shell/Logo";
import { Silk } from "@/components/home/Silk";
import { isDbConfigured } from "@/lib/db";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="grid grid-cols-1 min-h-dvh lg:grid-cols-2 lg:p-3.5">
      <div className="hero !hidden flex-col justify-end p-12 lg:!flex">
        <Silk loss={false} pulse={0} />
        <h2 className="max-w-[11em] text-[clamp(38px,4vw,60px)] font-semibold leading-[1.05] tracking-tight">See how your trading is really going.</h2>
        <p className="mt-5 max-w-[32em] text-lg leading-relaxed">Every result after charges, a journal for each session, and the habits that make or cost you money. TradeOS only reads your trades and can never place an order.</p>
        <p className="mt-8 text-sm text-white/80">Not investment advice. Educational and journaling use only.</p>
      </div>
      <div className="flex flex-col items-center justify-center gap-8 px-4 py-10">
        <Logo />
        <LoginForm enabled={isDbConfigured()} />
      </div>
    </div>
  );
}
