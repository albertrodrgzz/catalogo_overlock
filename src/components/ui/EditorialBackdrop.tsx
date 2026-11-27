export function EditorialBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden [transform:translateZ(0)] will-change-transform"
    >
      <div className="absolute inset-0 bg-[url('/assets/bg-newspaper-dark.webp')] bg-cover bg-center bg-no-repeat opacity-[0.55] brightness-[1.35] contrast-[1.08]" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0A0A0A]/45 via-transparent to-[#0A0A0A]/75" />
    </div>
  );
}
