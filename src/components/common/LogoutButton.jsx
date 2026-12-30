export default function LogoutButton({ onLogout }) {
  return (
    <button
      type="button"
      onClick={onLogout}
      className="min-h-11 shrink-0 cursor-pointer px-3 text-sm font-semibold tracking-wide text-red-700 hover:text-red-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
    >
      Sair
    </button>
  )
}
