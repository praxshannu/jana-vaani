export default function Typing({ label }: { label: string }) {
  return (
    <p role="status" aria-label={label} className="flex w-fit gap-1.5 rounded-3xl border border-line bg-white px-4 py-4">
      {[0, 150, 300].map((delay) => (
        <i key={delay} className="dot size-2 rounded-full bg-brand" style={{ animationDelay: `${delay}ms` }} />
      ))}
    </p>
  );
}
