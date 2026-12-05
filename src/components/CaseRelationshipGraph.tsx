import { useMemo, useState } from 'react';
import type {
  Account,
  CashOutEvent,
  Customer,
  Device,
  EntityLink,
  EvidenceRecord,
  IPAddress,
} from '../types/scrn';
import { INSTITUTIONS } from '../data/mockScenarios';
import { formatInrMinor } from '../utils/scrnLogic';

interface GraphNode {
  id: string;
  label: string;
  sublabel: string;
  kind: 'customer' | 'account' | 'device' | 'ip' | 'cashout';
  isCrossInstitution: boolean;
  x: number;
  y: number;
  detailLines: string[];
}

interface CaseRelationshipGraphProps {
  customer?: Customer;
  accounts: Account[];
  devices: Device[];
  ips: IPAddress[];
  cashOuts: CashOutEvent[];
  links: EntityLink[];
  evidenceRecords: EvidenceRecord[];
}

export function CaseRelationshipGraph({
  customer,
  accounts,
  devices,
  ips,
  cashOuts,
  links,
  evidenceRecords,
}: CaseRelationshipGraphProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);

  const nodes = useMemo<GraphNode[]>(() => {
    const list: GraphNode[] = [];
    const instName = (id: string) =>
      INSTITUTIONS.find((i) => i.id === id)?.short_code ?? id;

    if (customer) {
      list.push({
        id: customer.id,
        label: customer.masked_label,
        sublabel: `Sender · ${instName(customer.institution_id)}`,
        kind: 'customer',
        isCrossInstitution: false,
        x: 72,
        y: 120,
        detailLines: [
          `Segment: ${customer.segment}`,
          `Historical median ticket: ${formatInrMinor(customer.typical_ticket_minor, true)}`,
          `Institution: ${instName(customer.institution_id)}`,
        ],
      });
    }

    const senderAccounts = accounts.filter((a) => a.role_in_case === 'sender');
    const recipientAccounts = accounts.filter(
      (a) => a.role_in_case === 'recipient' || a.role_in_case === 'benign_counterparty'
    );
    const onwardAccounts = accounts.filter(
      (a) => a.role_in_case === 'onward_recipient' || a.role_in_case === 'cashout_linked'
    );

    senderAccounts.forEach((a, i) => {
      list.push({
        id: a.id,
        label: a.masked_number,
        sublabel: `Sender · ${instName(a.institution_id)}`,
        kind: 'account',
        isCrossInstitution: a.is_cross_institution,
        x: 220,
        y: 120 + i * 76,
        detailLines: [
          `Role: Sender account`,
          `Account tenure: ${a.account_age_days} days`,
          `Institution: ${instName(a.institution_id)}`,
        ],
      });
    });

    recipientAccounts.forEach((a, i) => {
      const roleText =
        a.role_in_case === 'benign_counterparty'
          ? 'Verified payee (Sim)'
          : 'Under review';
      list.push({
        id: a.id,
        label: a.masked_number,
        sublabel: `${roleText} · ${instName(a.institution_id)}`,
        kind: 'account',
        isCrossInstitution: a.is_cross_institution,
        x: 372,
        y: 120 + i * 86,
        detailLines: [
          `Status: ${a.role_in_case === 'benign_counterparty' ? 'Verified counterparty (Sim)' : 'Recipient account under review'}`,
          `Account tenure: ${a.account_age_days} days`,
          a.is_cross_institution
            ? `SIMULATED CROSS-INSTITUTION DATA (${instName(a.institution_id)})`
            : `Institution: ${instName(a.institution_id)}`,
        ],
      });
    });

    onwardAccounts.forEach((a, i) => {
      list.push({
        id: a.id,
        label: a.masked_number,
        sublabel: `Linked · ${instName(a.institution_id)}`,
        kind: 'account',
        isCrossInstitution: a.is_cross_institution,
        x: 524,
        y: 72 + i * 105,
        detailLines: [
          `Status: Possible linked account`,
          `Account tenure: ${a.account_age_days} days`,
          a.is_cross_institution
            ? `SIMULATED CROSS-INSTITUTION DATA (${instName(a.institution_id)})`
            : `Institution: ${instName(a.institution_id)}`,
        ],
      });
    });

    devices.forEach((d, i) => {
      list.push({
        id: d.id,
        label: d.masked_label.split(' (')[0],
        sublabel: d.is_new_for_customer ? 'New/Shared Device' : 'Known Device',
        kind: 'device',
        isCrossInstitution: false,
        x: 220 + i * 304,
        y: 268,
        detailLines: [
          `Device: ${d.masked_label}`,
          `Type: ${d.device_type}`,
          `New for customer: ${d.is_new_for_customer ? 'Yes' : 'No'}`,
        ],
      });
    });

    ips.forEach((ip, i) => {
      if (!links.some((l) => l.source_id === ip.id || l.target_id === ip.id)) return;
      list.push({
        id: ip.id,
        label: ip.masked_ip.split(' (')[0],
        sublabel: ip.network_type,
        kind: 'ip',
        isCrossInstitution: false,
        x: 372 + i * 140,
        y: 268,
        detailLines: [
          `Address: ${ip.masked_ip}`,
          `Network: ${ip.network_type}`,
          `Shared public NAT: ${ip.is_shared_public ? 'Yes (high false-positive risk)' : 'No'}`,
        ],
      });
    });

    cashOuts.forEach((co, i) => {
      list.push({
        id: co.id,
        label: co.id,
        sublabel: `${co.status}`,
        kind: 'cashout',
        isCrossInstitution: co.is_cross_institution,
        x: 668,
        y: 72 + i * 95,
        detailLines: [
          `Amount: ${formatInrMinor(co.amount_minor, true)}`,
          `Channel: ${co.channel}`,
          `Status: ${co.status}`,
          `Location: ${co.location_label}`,
          'SIMULATED CROSS-INSTITUTION DATA',
        ],
      });
    });

    return list;
  }, [customer, accounts, devices, ips, cashOuts, links]);

  const nodeMap = useMemo(() => {
    const map: Record<string, GraphNode> = {};
    for (const n of nodes) map[n.id] = n;
    return map;
  }, [nodes]);

  const selectedNode = selectedNodeId ? nodeMap[selectedNodeId] : null;
  const selectedLink = selectedLinkId ? links.find((l) => l.id === selectedLinkId) ?? null : null;
  const selectedLinkEvidence = selectedLink
    ? evidenceRecords.find((ev) => ev.id === selectedLink.evidence_id) ?? null
    : null;

  const fillForKind: Record<GraphNode['kind'], string> = {
    customer: '#EFF6FF',
    account: '#FFFFFF',
    device: '#F8FAFC',
    ip: '#F8FAFC',
    cashout: '#FEF2F2',
  };

  const strokeForKind: Record<GraphNode['kind'], string> = {
    customer: '#1D4ED8',
    account: '#64748B',
    device: '#475569',
    ip: '#475569',
    cashout: '#B91C1C',
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div>
          <span className="font-semibold text-slate-800">Interactive Relationship Graph</span>
          <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
          <span>Click or tab to any entity or transfer edge to inspect supporting evidence.</span>
        </div>
        <span className="font-mono text-amber-700 font-medium">
          SIMULATED CROSS-INSTITUTION DATA
        </span>
      </div>

      {/* Accessible SVG Graph */}
      <div className="border border-slate-200 rounded-lg bg-slate-50 overflow-x-auto">
        <svg
          viewBox="0 0 740 316"
          className="w-full min-w-[600px] h-auto"
          role="img"
          aria-label="Simulated entity and transfer trail graph"
        >
          <defs>
            <marker
              id="arrow-observed"
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 Z" fill="#475569" />
            </marker>
            <marker
              id="arrow-selected"
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 Z" fill="#1D4ED8" />
            </marker>
          </defs>

          {/* Edges */}
          {links.map((lnk) => {
            const src = nodeMap[lnk.source_id];
            const tgt = nodeMap[lnk.target_id];
            if (!src || !tgt) return null;
            const isSel = selectedLinkId === lnk.id;
            const midX = (src.x + tgt.x) / 2;
            const midY = (src.y + tgt.y) / 2 - 12;

            return (
              <g
                key={lnk.id}
                role="button"
                tabIndex={0}
                aria-label={`Edge ${lnk.relation_label} (${lnk.is_observed ? 'Observed' : 'Derived'})`}
                onClick={() => {
                  setSelectedLinkId(lnk.id);
                  setSelectedNodeId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedLinkId(lnk.id);
                    setSelectedNodeId(null);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                <line
                  x1={src.x}
                  y1={src.y}
                  x2={tgt.x}
                  y2={tgt.y}
                  stroke={isSel ? '#1D4ED8' : lnk.is_observed ? '#475569' : '#94A3B8'}
                  strokeWidth={isSel ? 2.6 : 1.6}
                  strokeDasharray={lnk.is_observed ? undefined : '5,4'}
                  markerEnd={isSel ? 'url(#arrow-selected)' : 'url(#arrow-observed)'}
                />
                {/* Invisible wider hit target */}
                <line
                  x1={src.x}
                  y1={src.y}
                  x2={tgt.x}
                  y2={tgt.y}
                  stroke="transparent"
                  strokeWidth={14}
                />
                <rect
                  x={midX - 54}
                  y={midY - 8}
                  width={108}
                  height={16}
                  rx={3}
                  fill={isSel ? '#EFF6FF' : '#FFFFFF'}
                  stroke={isSel ? '#1D4ED8' : '#CBD5E1'}
                  strokeWidth={1}
                />
                <text
                  x={midX}
                  y={midY + 3}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fill={isSel ? '#1E3A8A' : '#334155'}
                >
                  {lnk.relation_label.length > 18
                    ? `${lnk.relation_label.slice(0, 17)}…`
                    : lnk.relation_label}
                </text>
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const isSel = selectedNodeId === node.id;
            return (
              <g
                key={node.id}
                role="button"
                tabIndex={0}
                aria-label={`Entity ${node.label}, ${node.sublabel}`}
                onClick={() => {
                  setSelectedNodeId(node.id);
                  setSelectedLinkId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedNodeId(node.id);
                    setSelectedLinkId(null);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                <rect
                  x={node.x - 62}
                  y={node.y - 24}
                  width={124}
                  height={48}
                  rx={6}
                  fill={fillForKind[node.kind]}
                  stroke={isSel ? '#1D4ED8' : strokeForKind[node.kind]}
                  strokeWidth={isSel ? 2.5 : 1.25}
                />
                <text
                  x={node.x}
                  y={node.y - 4}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fill="#0F172A"
                >
                  {node.label.length > 17 ? `${node.label.slice(0, 16)}…` : node.label}
                </text>
                <text
                  x={node.x}
                  y={node.y + 11}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontFamily="DM Sans, sans-serif"
                  fill="#475569"
                >
                  {node.sublabel.length > 20 ? `${node.sublabel.slice(0, 19)}…` : node.sublabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend + Quick Selector Buttons for keyboard accessibility */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span>Solid edge = Observed transfer/link</span>
          <span>Dashed edge = Derived device/telemetry link</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {nodes.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                setSelectedNodeId(n.id);
                setSelectedLinkId(null);
              }}
              className={`px-2 py-1 rounded border text-xs font-mono transition-colors ${
                selectedNodeId === n.id
                  ? 'bg-blue-50 border-blue-600 text-blue-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {n.label.split(' (')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Inspector Panel for Selected Node or Edge */}
      <div
        aria-live="polite"
        className="border border-slate-200 rounded-md bg-white p-4 text-sm"
      >
        {selectedNode ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">{selectedNode.label}</span>
              <span className="font-mono text-xs text-slate-500">
                {selectedNode.isCrossInstitution ? 'SIMULATED CROSS-INSTITUTION DATA' : 'SIMULATED ENTITY'}
              </span>
            </div>
            <div className="text-xs text-slate-600">{selectedNode.sublabel}</div>
            <ul className="mt-2 space-y-1 text-xs text-slate-700 list-disc list-inside">
              {selectedNode.detailLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        ) : selectedLink ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">
                Connection: {selectedLink.relation_label}
              </span>
              <span className="font-mono text-xs text-slate-500">
                {selectedLink.is_observed ? 'Observed Fact' : 'Derived Link'}
                {selectedLink.is_cross_institution ? ' · SIMULATED CROSS-INSTITUTION DATA' : ''}
              </span>
            </div>
            {selectedLinkEvidence && (
              <div className="text-xs text-slate-700 space-y-1 pt-1">
                <div className="font-medium text-slate-900">{selectedLinkEvidence.title}</div>
                <p>{selectedLinkEvidence.detail}</p>
                <div className="font-mono text-slate-500">
                  Evidence ID: {selectedLinkEvidence.id} · Source: {selectedLinkEvidence.source_ref}
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Select any entity node or connecting edge above to inspect its simulated evidence record and institution origin.
          </p>
        )}
      </div>
    </div>
  );
}
