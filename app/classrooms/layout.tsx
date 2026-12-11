import AppHeader from "../components/AppHeader";

export default function ClassroomsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppHeader>{children}</AppHeader>;
}
