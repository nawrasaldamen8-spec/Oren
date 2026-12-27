import {
  ANALYZER_MOCK_ROWS,
  ANALYZER_MOCK_SUMMARY,
  COMPARE_MOCK_ROWS,
  VIZ_CELLS,
  type LandingToolTab,
} from './LandingMockData';

interface LandingRightViewsProps {
  readonly activeTab: LandingToolTab;
  readonly animateViz: boolean;
  readonly scrollDir: 1 | -1;
}

function viewClass(isVisible: boolean): string {
  return isVisible ? 'landing-tool-view is-visible' : 'landing-tool-view';
}

export function LandingRightViews({
  activeTab,
  animateViz,
  scrollDir,
}: LandingRightViewsProps) {
  return (
    <div className="landing-right-body" data-dir={scrollDir}>
      {/* 1. Visualizer */}
      <div className={viewClass(activeTab === 'visualizer')}>
        <div className={`landing-vis-card${animateViz ? ' is-animating' : ''}`}>
          <div className="landing-bars">
            {VIZ_CELLS.map((cell) => (
              <div
                key={cell.index}
                className={`landing-bar-col${cell.index === 3 ? ' is-shift-a' : cell.index === 4 ? ' is-shift-b' : ''}`}
              >
                <span className={`landing-bar-val tabular-nums${cell.highlighted ? ' is-hi' : ''}`}>
                  {cell.value}
                </span>
                <div
                  className={`landing-bar-rect${cell.highlighted ? ' is-hi' : ''}`}
                  style={{ height: `${cell.pct}%` }}
                />
              </div>
            ))}
          </div>

          <div className="landing-boxes">
            {VIZ_CELLS.map((cell) => (
              <div key={cell.index} className="landing-box-slot">
                <div className="landing-box-ptrs">
                  {(cell.pointers ?? []).map((ptr) => (
                    <span
                      key={ptr}
                      className={`landing-ptr${ptr === 'j' ? ' is-ptr-j' : ' is-ptr-i'}`}
                    >
                      {ptr}
                    </span>
                  ))}
                </div>
                <div
                  className={`landing-box-cell tabular-nums${cell.highlighted ? ' is-hi' : ''}${cell.index === 3 ? ' is-shift-a' : cell.index === 4 ? ' is-shift-b' : ''}`}
                >
                  {cell.value}
                </div>
                <span className="landing-box-idx tabular-nums">{cell.index}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="landing-pb-bar tabular-nums">
          <div className="landing-pb-top">
            <span>A[4] = A[3] (shift 9)</span>
            <span className="landing-pb-meta">
              <span className="landing-pb-speed">Real</span>
              <span className="landing-pb-step">6 / 24</span>
            </span>
          </div>
          <div className="landing-scrub">
            <span />
          </div>
        </div>
      </div>

      {/* 2. Analyzer */}
      <div className={viewClass(activeTab === 'analyzer')}>
        <div className="landing-an-toolbar">
          <div className="landing-seg">
            <span>Fast</span>
            <span className="is-active">Standard</span>
            <span>Deep</span>
          </div>
          <span className="landing-an-mode">Sort</span>
        </div>

        <div className="landing-an-summary">
          {ANALYZER_MOCK_SUMMARY.map((item) => (
            <div key={item.label} className="landing-an-cell">
              <div className="landing-an-top">
                <span className="landing-an-label">{item.label}</span>
                <span className="landing-an-dist">{item.dist}</span>
              </div>
              <div className="landing-an-bigo">{item.bigO}</div>
            </div>
          ))}
        </div>

        <div className="landing-table-card">
          <table className="flat-table landing-mock-table tabular-nums">
            <thead>
              <tr>
                <th>n</th>
                <th>Best</th>
                <th>Avg</th>
                <th>Worst</th>
                <th>ms</th>
              </tr>
            </thead>
            <tbody>
              {ANALYZER_MOCK_ROWS.map((row) => (
                <tr key={row.n}>
                  <td>{row.n}</td>
                  <td>{row.best}</td>
                  <td>{row.avg}</td>
                  <td>{row.worst}</td>
                  <td>{row.ms}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Charts */}
      <div className={viewClass(activeTab === 'charts')}>
        <div className="landing-charts-head">
          <div className="landing-charts-title-row">
            <span className="landing-charts-title">Big-O Reference</span>
            <span className="landing-charts-match tabular-nums">Match: O(n log n)</span>
          </div>
          <div className="landing-seg">
            <span className="is-active">Linear</span>
            <span>Log</span>
          </div>
        </div>

        <div className="landing-chart-card">
          <div className="landing-chart-legend">
            <span>
              <i style={{ background: '#d97757' }} />
              Measured
            </span>
            <span>
              <i style={{ background: '#c9a96e' }} />
              O(n log n)
            </span>
            <span>
              <i style={{ background: '#c77d99' }} />
              O(n^2)
            </span>
          </div>
          <svg
            viewBox="0 0 460 170"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <line x1="16" y1="16" x2="444" y2="16" stroke="#374151" strokeDasharray="3 3" />
            <line x1="16" y1="62" x2="444" y2="62" stroke="#374151" strokeDasharray="3 3" />
            <line x1="16" y1="108" x2="444" y2="108" stroke="#374151" strokeDasharray="3 3" />
            <line x1="16" y1="152" x2="444" y2="152" stroke="#374151" />
            <path
              className="landing-draw-path"
              pathLength={1}
              d="M 16 150 Q 220 132 320 84 T 444 18"
              fill="none"
              stroke="#c77d99"
              strokeWidth="1.6"
              strokeDasharray="1"
              vectorEffect="non-scaling-stroke"
            />
            <path
              className="landing-draw-path"
              pathLength={1}
              d="M 16 150 Q 220 134 320 112 T 444 82"
              fill="none"
              stroke="#c9a96e"
              strokeWidth="1.6"
              vectorEffect="non-scaling-stroke"
            />
            <path
              className="landing-draw-path"
              pathLength={1}
              d="M 16 150 Q 220 136 320 114 T 444 85"
              fill="none"
              stroke="#d97757"
              strokeWidth="2.4"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      </div>

      {/* 4. Compare */}
      <div className={viewClass(activeTab === 'compare')}>
        <div className="landing-cmp-summary">
          <div className="landing-cmp-card is-a">
            <span className="landing-cmp-name">bubble-sort.oren</span>
            <span className="landing-cmp-bigo">O(n^2)</span>
            <span className="landing-cmp-meta tabular-nums">
              n=500 · 807,121 ops · 69.76 ms
            </span>
          </div>
          <div className="landing-cmp-card is-b">
            <span className="landing-cmp-name">merge-sort.oren</span>
            <span className="landing-cmp-bigo">O(n log n)</span>
            <span className="landing-cmp-meta tabular-nums">
              n=500 · 81,096 ops · 10.66 ms
            </span>
          </div>
        </div>

        <div className="landing-chart-card">
          <div className="landing-chart-legend">
            <span>
              <i style={{ background: '#d97757' }} />
              bubble-sort.oren
            </span>
            <span>
              <i style={{ background: '#7ea3cc' }} />
              merge-sort.oren
            </span>
          </div>
          <svg
            viewBox="0 0 460 150"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <line x1="16" y1="16" x2="444" y2="16" stroke="#374151" strokeDasharray="3 3" />
            <line x1="16" y1="58" x2="444" y2="58" stroke="#374151" strokeDasharray="3 3" />
            <line x1="16" y1="100" x2="444" y2="100" stroke="#374151" strokeDasharray="3 3" />
            <line x1="16" y1="138" x2="444" y2="138" stroke="#374151" />
            <path
              className="landing-draw-path"
              pathLength={1}
              d="M 16 136 Q 210 128 310 92 T 444 18"
              fill="none"
              stroke="#d97757"
              strokeWidth="2.4"
              vectorEffect="non-scaling-stroke"
            />
            <path
              className="landing-draw-path"
              pathLength={1}
              d="M 16 136 Q 210 133 310 128 T 444 120"
              fill="none"
              stroke="#7ea3cc"
              strokeWidth="2.4"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>

        <div className="landing-table-card">
          <table className="flat-table landing-mock-table tabular-nums">
            <thead>
              <tr>
                <th>n</th>
                <th>A</th>
                <th>B</th>
                <th>A/B</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE_MOCK_ROWS.map((row) => (
                <tr key={row.n}>
                  <td>{row.n}</td>
                  <td>{row.a}</td>
                  <td>{row.b}</td>
                  <td>{row.ratio}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
