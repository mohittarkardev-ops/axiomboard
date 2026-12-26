import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-900 p-6">
      <h1 className="text-2xl font-bold mb-2">Board Not Found</h1>
      <p className="text-sm text-slate-600 mb-4">
        The requested page does not exist in AxiomBoard.
      </p>
      <Link
        href="/"
        className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
      >
        Return to Whiteboard
      </Link>
    </div>
  );
}
