export const dynamic = "force-dynamic";

export default function ApplicationsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="w-full space-y-4 fill-viewport:flex fill-viewport:flex-col fill-viewport:flex-1 fill-viewport:min-h-0">
      {children}
    </div>
  );
}
