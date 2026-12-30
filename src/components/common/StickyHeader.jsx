export default function StickyHeader({ children, id }) {
  return (
    <header id={id} className="sticky top-0 z-40 border-b border-white/20 bg-white/65 backdrop-blur-md">
      {children}
    </header>
  )
}
