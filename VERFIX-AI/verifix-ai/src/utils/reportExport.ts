import type { InvestigationDetail } from '../types';

function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'verifix-report';
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadMarkdownReport(inv: InvestigationDetail): void {
  const dateStr = new Date(inv.report?.generatedAt || inv.updatedAt).toLocaleString();
  const modeLabel = inv.analysisMode === 'gemini' ? 'Gemini AI Analysis' : 'Local Demo Engine';

  const lines: string[] = [
    `# ${inv.report?.title || `VeriFix AI Report — ${inv.title}`}`,
    ``,
    `Project: ${inv.projectName} | Language: ${inv.language} | Mode: ${modeLabel} | Generated: ${dateStr}`,
    ``,
    `## Original Bug Description`,
    inv.description,
    inv.errorMessage ? `\nError Message: ${inv.errorMessage}` : '',
    ``,
    `## Reproduction Status`,
    inv.reproductionDetail || inv.report?.reproductionSummary || 'Not available.',
    ...inv.reproductionSteps.map((s, idx) => `${idx + 1}. ${s}`),
    ``,
    `## Possible Root Causes`,
    ...inv.hypotheses.map(
      (h) => `- **${h.title}** (${h.confidence}% confidence): ${h.explanation} Evidence: ${h.evidenceSummary}`,
    ),
    ``,
    `## Tests Performed & Results`,
    ...inv.testCases.map(
      (t) => `- [${t.status.toUpperCase()}] **${t.name}** (${t.durationMs}ms): ${t.actualOutput}`,
    ),
    ``,
    `## Conflicting Evidence`,
    inv.conflicts.length > 0
      ? inv.conflicts
          .map(
            (c) =>
              `- **${c.title}** (${c.status}): ${c.agentA} concluded "${c.conclusionA}" while ${c.agentB} concluded "${c.conclusionB}". Why it matters: ${c.explanation}`,
          )
          .join('\n')
      : 'No conflicting tool or agent conclusions were detected.',
    ``,
    `## Recommended Fix`,
    inv.proposedFixExplanation || inv.report?.recommendedFixExplanation || 'Review investigation details.',
    ``,
    inv.proposedFixCode
      ? `\`\`\`${inv.language.toLowerCase().replace(/[^a-z0-9]/g, '')}\n${inv.proposedFixCode}\n\`\`\``
      : '',
    ``,
    `## Verification Status`,
    inv.report?.verificationSummary || inv.verificationStatus,
    ``,
    `## Rollback Recommendation`,
    inv.report?.rollbackRecommendation || 'No rollback required.',
  ];

  triggerDownload(
    `${slugify(inv.title)}-report.md`,
    lines.filter((l) => l !== undefined).join('\n'),
    'text/markdown;charset=utf-8',
  );
}

export function downloadHtmlReport(inv: InvestigationDetail): void {
  const dateStr = escapeHtml(new Date(inv.report?.generatedAt || inv.updatedAt).toLocaleString());
  const modeLabel = inv.analysisMode === 'gemini' ? 'Gemini AI Analysis' : 'Local Demo Engine';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(inv.title)} — VeriFix AI Report</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 32px 16px; line-height: 1.6; }
    .sheet { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 36px; }
    h1 { margin: 0 0 8px; font-size: 26px; }
    h2 { margin: 28px 0 10px; font-size: 16px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; color: #1e3a8a; }
    .meta { font-size: 13px; color: #64748b; margin-bottom: 24px; }
    pre { background: #0f172a; color: #e2e8f0; padding: 14px; border-radius: 8px; overflow-x: auto; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    th { background: #f8fafc; color: #334155; font-weight: 600; }
    .item { padding: 10px 0; border-bottom: 1px solid #f1f5f9; }
    .conflict { background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 14px; margin-top: 10px; }
    .footer { margin-top: 32px; font-size: 12px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="sheet">
    <h1>${escapeHtml(inv.title)}</h1>
    <div class="meta">Project: ${escapeHtml(inv.projectName)} &middot; Language: ${escapeHtml(inv.language)} &middot; Mode: ${escapeHtml(modeLabel)} &middot; Generated: ${dateStr}</div>

    <h2>Original Bug Description</h2>
    <p>${escapeHtml(inv.description)}</p>
    ${inv.errorMessage ? `<p><strong>Error message:</strong> ${escapeHtml(inv.errorMessage)}</p>` : ''}

    <h2>Reproduction Status</h2>
    <p>${escapeHtml(inv.reproductionDetail || inv.report?.reproductionSummary || '')}</p>
    ${inv.reproductionSteps.length > 0 ? `<ol>${inv.reproductionSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>` : ''}

    <h2>Possible Root Causes</h2>
    ${inv.hypotheses
      .map(
        (h) =>
          `<div class="item"><strong>${escapeHtml(h.title)}</strong> (${h.confidence}% confidence)<br />${escapeHtml(h.explanation)}<br /><span style="color:#475569;font-size:13px;">Evidence: ${escapeHtml(h.evidenceSummary)}</span></div>`,
      )
      .join('')}

    <h2>Tests Performed and Results</h2>
    <table>
      <thead><tr><th>Test Case</th><th>Status</th><th>Actual Output</th><th>Time</th></tr></thead>
      <tbody>
        ${inv.testCases
          .map(
            (t) =>
              `<tr><td><strong>${escapeHtml(t.name)}</strong></td><td>${escapeHtml(t.status)}</td><td>${escapeHtml(t.actualOutput)}</td><td>${t.durationMs}ms</td></tr>`,
          )
          .join('')}
      </tbody>
    </table>

    <h2>Conflicting Evidence</h2>
    ${
      inv.conflicts.length > 0
        ? inv.conflicts
            .map(
              (c) =>
                `<div class="conflict"><strong>${escapeHtml(c.title)} (${escapeHtml(c.status)})</strong><p>${escapeHtml(c.agentA)}: ${escapeHtml(c.conclusionA)}</p><p>${escapeHtml(c.agentB)}: ${escapeHtml(c.conclusionB)}</p><p>${escapeHtml(c.explanation)}</p></div>`,
            )
            .join('')
        : '<p>No conflicting conclusions were detected between agents.</p>'
    }

    <h2>Recommended Fix</h2>
    <p>${escapeHtml(inv.proposedFixExplanation)}</p>
    ${inv.proposedFixCode ? `<pre><code>${escapeHtml(inv.proposedFixCode)}</code></pre>` : ''}

    <h2>Verification Status</h2>
    <p>${escapeHtml(inv.report?.verificationSummary || inv.verificationStatus)}</p>

    <h2>Rollback Recommendation</h2>
    <p>${escapeHtml(inv.report?.rollbackRecommendation || 'No rollback required.')}</p>

    <div class="footer">Generated by VeriFix AI — Verifiable Multi-Agent Code &amp; Incident Resolution (AICUXORA 2027 PS-07)</div>
  </div>
</body>
</html>`;

  triggerDownload(`${slugify(inv.title)}-report.html`, html, 'text/html;charset=utf-8');
}
