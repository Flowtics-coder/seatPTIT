export default function HomePage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm text-center space-y-2">
        <div className="mx-auto w-12 h-12 rounded-xl bg-ptit text-white flex items-center justify-center font-extrabold text-xl">
          S
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Seat<span className="text-ptit">PTIT</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Frontend &amp; Backend scaffold sẵn sàng.
        </p>
      </div>
    </main>
  );
}
