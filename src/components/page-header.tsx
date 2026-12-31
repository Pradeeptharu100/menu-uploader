interface PageHeaderProps {
  title: string;
  description: string;
  endpoint?: string;
  method?: "GET" | "POST" | "GET / POST";
  actions?: React.ReactNode;
}

export function PageHeader({
  title,
  description,
  endpoint,
  method,
  actions,
}: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[24px] font-medium tracking-[-0.02em] text-[#171717]">
            {title}
          </h1>
          {endpoint && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-black/[0.08] bg-white px-2 py-0.5 font-mono text-[11px] text-[#525252]">
              {method && (
                <span className="font-medium text-[#b45309]">{method}</span>
              )}
              <span>{endpoint}</span>
            </span>
          )}
        </div>
        <p className="mt-1 text-[14px] text-[#525252]">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
