'use client';
import { fmtQty, Health, HoldingTable, Panel } from '../../components/ui/index';
import { useWorkspace } from '../workspace/workspace-context';
export function HealthView() {
  const { privacy, readOnly, result, missing, stale, unknownCosts, name, add, setSelected } =
    useWorkspace();
  return (
    <>
      {unknownCosts.length > 0 && (
        <Panel
          title="Missing acquisition history"
          description="Reported statement holdings are valued, but excluded from unrealized profit and loss until acquisition records reconcile."
        >
          <HoldingTable
            holdings={unknownCosts}
            privacy={privacy}
            name={name}
            onSelect={setSelected}
          />
        </Panel>
      )}
      <Panel
        title="Missing valuations"
        description="Excluded from market value and unrealized gain totals."
      >
        {missing.length ? (
          <HoldingTable
            holdings={missing}
            privacy={privacy}
            name={name}
            onSelect={setSelected}
            onAdd={readOnly ? undefined : add}
          />
        ) : (
          <Health
            good
            title="All holdings have a valuation"
            description="Every open position is priced or has a recorded balance."
          />
        )}
      </Panel>
      <Panel
        title="Stale quotes"
        description="Recorded prices more than seven days old. Quote updates are manual."
      >
        {stale.length ? (
          <HoldingTable
            holdings={stale}
            privacy={privacy}
            name={name}
            onSelect={setSelected}
            onAdd={readOnly ? undefined : add}
          />
        ) : (
          <Health
            good
            title="No stale quotes"
            description="No dated prices older than seven days."
          />
        )}
      </Panel>
      <Panel
        title="Incomplete disposals"
        description="Unmatched disposal units are excluded from realized gains."
      >
        {result.issues.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Owner</th>
                  <th>Unmatched units</th>
                  <th>Issue</th>
                </tr>
              </thead>
              <tbody>
                {result.issues.map((i, j) => (
                  <tr key={j}>
                    <td>{i.name}</td>
                    <td>{name(i.member)}</td>
                    <td>{fmtQty(i.units, privacy)}</td>
                    <td>{i.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Health
            good
            title="No unmatched disposals"
            description="Recorded acquisitions cover all recorded disposal units."
          />
        )}
      </Panel>
    </>
  );
}
