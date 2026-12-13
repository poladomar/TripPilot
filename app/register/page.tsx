import { AuthForm } from "@/components/auth-form";
export const metadata = {
  title: "Register",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <AuthForm create />;
}
