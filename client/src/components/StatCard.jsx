export default function StatCard({ icon: Icon, label, value, subtext, accent = false }) {
  return (
    <div className="glass-card p-5 transition-all duration-200 hover:border-[#A3E635]/30">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
            {label}
          </p>
          <p
            className={`mt-2 text-3xl font-extrabold tracking-tight ${
              accent ? 'text-[#A3E635]' : 'text-white'
            }`}
          >
            {value}
          </p>
          {subtext && (
            <p className="mt-1.5 text-xs text-[#71717A]">{subtext}</p>
          )}
        </div>
        {Icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#A3E635]/10 border border-[#A3E635]/20 text-[#A3E635]">
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
