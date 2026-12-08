export function FiberOpticDiagram() {
  return (
    <div
      className="relative w-full h-full min-h-[240px] bg-[#111113] text-white p-6 sm:p-8 flex flex-col justify-between overflow-hidden"
      aria-label="Skema topologi jaringan serat optik FTTH dari OLT menuju pelanggan"
    >
      <div className="flex items-center justify-between text-xs font-mono text-white/50">
        <span>TOPOLOGI FTTH · GPON</span>
        <span className="tabular-nums text-[#E11D48]">1490 nm / 1310 nm</span>
      </div>

      <svg
        viewBox="0 0 560 190"
        className="w-full h-auto my-4"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Subtle architectural grid lines */}
        <line x1="20" y1="30" x2="540" y2="30" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <line x1="20" y1="95" x2="540" y2="95" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <line x1="20" y1="160" x2="540" y2="160" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />

        {/* Backbone optical path */}
        <path
          d="M 106 95 L 222 95"
          stroke="#C8102E"
          strokeWidth="2.5"
        />
        {/* Distribution branches */}
        <path
          d="M 294 95 C 330 95, 330 48, 370 48"
          stroke="#C8102E"
          strokeWidth="1.75"
        />
        <path
          d="M 294 95 L 370 95"
          stroke="rgba(255,255,255,0.5)"
          strokeWidth="1.5"
        />
        <path
          d="M 294 95 C 330 95, 330 142, 370 142"
          stroke="rgba(255,255,255,0.5)"
          strokeWidth="1.5"
        />

        {/* Drop cable to ONT */}
        <path d="M 432 48 L 468 48" stroke="#C8102E" strokeWidth="1.75" strokeDasharray="4 4" />
        <path d="M 432 95 L 468 95" stroke="rgba(255,255,255,0.35)" strokeWidth="1.25" strokeDasharray="4 4" />
        <path d="M 432 142 L 468 142" stroke="rgba(255,255,255,0.35)" strokeWidth="1.25" strokeDasharray="4 4" />

        {/* Node 1: Central OLT */}
        <rect
          x="22"
          y="63"
          width="84"
          height="64"
          rx="4"
          fill="#1B1B1F"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1"
        />
        <rect x="22" y="63" width="84" height="4" rx="2" fill="#C8102E" />
        <text x="64" y="92" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontFamily="JetBrains Mono, monospace" fontWeight="500">
          OLT
        </text>
        <text x="64" y="110" textAnchor="middle" fill="rgba(255,255,255,0.5)" fontSize="9.5" fontFamily="DM Sans, sans-serif">
          Sentral Optik
        </text>

        {/* Splice indicator */}
        <circle cx="164" cy="95" r="5" fill="#111113" stroke="#C8102E" strokeWidth="2" />
        <text x="164" y="79" textAnchor="middle" fill="rgba(255,255,255,0.55)" fontSize="9" fontFamily="JetBrains Mono, monospace">
          0.02 dB
        </text>

        {/* Node 2: ODC Splitter */}
        <rect
          x="222"
          y="69"
          width="72"
          height="52"
          rx="4"
          fill="#1B1B1F"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1"
        />
        <text x="258" y="92" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontFamily="JetBrains Mono, monospace" fontWeight="500">
          ODC
        </text>
        <text x="258" y="108" textAnchor="middle" fill="rgba(255,255,255,0.5)" fontSize="9" fontFamily="DM Sans, sans-serif">
          Splitter 1:8
        </text>

        {/* Node 3: ODP Array */}
        {[
          { y: 32, label: 'ODP-01', active: true },
          { y: 79, label: 'ODP-02', active: false },
          { y: 126, label: 'ODP-03', active: false },
        ].map((node) => (
          <g key={node.label}>
            <rect
              x="370"
              y={node.y}
              width="62"
              height="32"
              rx="4"
              fill={node.active ? '#23161A' : '#1B1B1F'}
              stroke={node.active ? '#C8102E' : 'rgba(255,255,255,0.18)'}
              strokeWidth="1"
            />
            <text
              x="401"
              y={node.y + 20}
              textAnchor="middle"
              fill={node.active ? '#FFFFFF' : 'rgba(255,255,255,0.7)'}
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {node.label}
            </text>
          </g>
        ))}

        {/* Node 4: ONT Endpoints */}
        {[
          { y: 34, label: 'ONT · 1G', active: true },
          { y: 81, label: 'ONT · IoT', active: false },
          { y: 128, label: '5G Backhaul', active: false },
        ].map((end) => (
          <g key={end.label}>
            <rect
              x="468"
              y={end.y}
              width="72"
              height="28"
              rx="4"
              fill="transparent"
              stroke={end.active ? 'rgba(200,16,46,0.75)' : 'rgba(255,255,255,0.14)'}
              strokeWidth="1"
            />
            <text
              x="504"
              y={end.y + 17.5}
              textAnchor="middle"
              fill={end.active ? '#FFFFFF' : 'rgba(255,255,255,0.55)'}
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {end.label}
            </text>
          </g>
        ))}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10 text-xs text-white/60">
        <span>Praktik Fusion Splicing & Pengukuran OTDR</span>
        <span className="font-mono tabular-nums text-white/80">Standar PT Telkom Akses</span>
      </div>
    </div>
  );
}
