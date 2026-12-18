import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const NAVY = [11, 27, 58];
const GOLD = [201, 162, 74];
const GOLD_LIGHT = [227, 193, 112];
const TEXT_DARK = [15, 23, 42];
const TEXT_MUTED = [91, 107, 130];
const BG_SUBTLE = [247, 248, 252];

export function buildEditableSections(brief) {
  const analysis = brief?.analysis || {};
  const saved = brief?.briefSections || {};

  const confirmed = analysis.confirmed || [];
  const defaultObjectives = confirmed.map((c) => `• ${c.title}`).join('\n');

  return {
    projectTitle: saved.projectTitle || brief?.title || 'Untitled Project Brief',
    overview: saved.overview || analysis.summary || 'Not specified',
    objectives: saved.objectives || defaultObjectives || 'Not specified',
    constraints: saved.constraints || 'Not specified',
    acceptanceCriteria: saved.acceptanceCriteria || 'Not specified',
    finalNotes: saved.finalNotes || 'Pending final client review and sign-off.',
  };
}

export function buildBriefPlainText(brief) {
  const sections = buildEditableSections(brief);
  const analysis = brief?.analysis || {};
  const confirmed = analysis.confirmed || [];
  const unclear = analysis.unclear || [];
  const missing = analysis.missing || [];
  const questions = analysis.clarificationQuestions || [];
  const answered = questions.filter((q) => q.status === 'answered');
  const pending = questions.filter((q) => q.status !== 'answered');
  const warnings = analysis.scopeWarnings || [];
  const hiddenRequirements = analysis.hiddenRequirements || [];
  const dependencies = analysis.dependencies || [];
  const assumptions = analysis.assumptions || [];
  const deliverables = (analysis.deliverables || []).filter(
    (d) => d.source === 'confirmed' || d.approved
  );

  return [
    `BRIEFREADY PROJECT BRIEF`,
    `Plan Better. Build Smarter.`,
    `Generated: ${new Date().toLocaleDateString()}`,
    ``,
    `1. PROJECT TITLE`,
    sections.projectTitle,
    ``,
    `2. ORIGINAL CLIENT REQUEST (Preserved Verbatim)`,
    brief.rawText,
    ``,
    `3. PROJECT OVERVIEW`,
    sections.overview,
    ``,
    `4. OBJECTIVES`,
    sections.objectives,
    ``,
    `5. CONFIRMED REQUIREMENTS (${confirmed.length})`,
    confirmed.length
      ? confirmed
          .map(
            (c) =>
              `- [CONFIRMED] ${c.title}: ${c.description}${
                c.answeredByClient ? ' (Answered by client)' : ''
              }`
          )
          .join('\n')
      : 'None confirmed yet.',
    ``,
    `6. UNCLEAR REQUIREMENTS (${unclear.length})`,
    unclear.length
      ? unclear.map((u) => `- [UNCLEAR] ${u.title}: ${u.description}`).join('\n')
      : 'None remaining.',
    ``,
    `7. MISSING INFORMATION (${missing.length})`,
    missing.length
      ? missing.map((m) => `- [MISSING] ${m.title}: ${m.description}`).join('\n')
      : 'None remaining.',
    ``,
    `8. CLARIFICATION ANSWERS (${answered.length})`,
    answered.length
      ? answered.map((q) => `- Q: ${q.text}\n  A (Client): ${q.answer}`).join('\n')
      : 'No clarifications answered yet.',
    ``,
    `9. PENDING QUESTIONS (${pending.length})`,
    pending.length
      ? pending.map((q) => `- [PENDING] ${q.text}`).join('\n')
      : 'No pending questions.',
    ``,
    `10. SCOPE WARNINGS (${warnings.length})`,
    warnings.length
      ? warnings
          .map((w) => `- [${String(w.severity || 'medium').toUpperCase()}] ${w.message} — ${w.reason}`)
          .join('\n')
      : 'None flagged.',
    ...(hiddenRequirements.length
      ? [
          ``,
          `HIDDEN REQUIREMENTS (${hiddenRequirements.length})`,
          ...hiddenRequirements.map((h) => `- ${h.title}: ${h.description}`),
        ]
      : []),
    ...(dependencies.length
      ? [
          ``,
          `DEPENDENCIES (${dependencies.length})`,
          ...dependencies.map((d) => `- ${d.item} (Depends on: ${d.dependsOn})`),
        ]
      : []),
    ...(assumptions.length
      ? [
          ``,
          `ASSUMPTIONS FOR HUMAN REVIEW (${assumptions.length})`,
          ...assumptions.map((a) => `- [NEEDS REVIEW] ${a.statement}`),
        ]
      : []),
    ``,
    `11. APPROVED DELIVERABLES (${deliverables.length})`,
    deliverables.length
      ? deliverables.map((d) => `- [${d.completed ? 'x' : ' '}] ${d.title}`).join('\n')
      : 'No deliverables approved yet.',
    ``,
    `12. PROJECT CONSTRAINTS`,
    sections.constraints || 'Not specified',
    ``,
    `13. ACCEPTANCE CRITERIA`,
    sections.acceptanceCriteria || 'Not specified',
    ``,
    `14. FINAL NOTES`,
    sections.finalNotes || 'Not specified',
  ].join('\n');
}

export function buildBriefMarkdown(brief) {
  const sections = buildEditableSections(brief);
  const analysis = brief?.analysis || {};
  const confirmed = analysis.confirmed || [];
  const unclear = analysis.unclear || [];
  const missing = analysis.missing || [];
  const questions = analysis.clarificationQuestions || [];
  const answered = questions.filter((q) => q.status === 'answered');
  const pending = questions.filter((q) => q.status !== 'answered');
  const warnings = analysis.scopeWarnings || [];
  const hiddenRequirements = analysis.hiddenRequirements || [];
  const dependencies = analysis.dependencies || [];
  const assumptions = analysis.assumptions || [];
  const deliverables = (analysis.deliverables || []).filter(
    (d) => d.source === 'confirmed' || d.approved
  );

  return [
    `# ${sections.projectTitle}`,
    `*Generated with BriefReady — Clarity before code.*`,
    ``,
    `## 1. Project Title`,
    sections.projectTitle,
    ``,
    `## 2. Original Client Request`,
    `> ${brief.rawText.replace(/\n/g, '\n> ')}`,
    ``,
    `## 3. Project Overview`,
    sections.overview,
    ``,
    `## 4. Objectives`,
    sections.objectives,
    ``,
    `## 5. Confirmed Requirements`,
    confirmed.length
      ? confirmed
          .map(
            (c) =>
              `- **Confirmed:** **${c.title}** — ${c.description}${
                c.answeredByClient ? ' *(Answered by client)*' : ''
              }`
          )
          .join('\n')
      : '- None confirmed yet.',
    ``,
    `## 6. Unclear Requirements`,
    unclear.length
      ? unclear.map((u) => `- **Unclear:** **${u.title}** — ${u.description}`).join('\n')
      : '- None remaining.',
    ``,
    `## 7. Missing Information`,
    missing.length
      ? missing.map((m) => `- **Missing:** **${m.title}** — ${m.description}`).join('\n')
      : '- None remaining.',
    ``,
    `## 8. Clarification Answers`,
    answered.length
      ? answered.map((q) => `- **${q.text}**\n  - Client Answer: ${q.answer}`).join('\n')
      : '- No clarifications answered yet.',
    ``,
    `## 9. Pending Questions`,
    pending.length
      ? pending.map((q) => `- **Pending:** ${q.text}`).join('\n')
      : '- None.',
    ``,
    `## 10. Scope Warnings`,
    warnings.length
      ? warnings
          .map((w) => `- **[${String(w.severity || 'medium').toUpperCase()}]** ${w.message} — ${w.reason}`)
          .join('\n')
      : '- None flagged.',
    ...(hiddenRequirements.length
      ? [
          ``,
          `### Hidden Requirements`,
          ...hiddenRequirements.map((h) => `- **${h.title}** — ${h.description}`),
        ]
      : []),
    ...(dependencies.length
      ? [
          ``,
          `### Dependencies`,
          ...dependencies.map((d) => `- **${d.item}** — Depends on: ${d.dependsOn}`),
        ]
      : []),
    ...(assumptions.length
      ? [
          ``,
          `### Assumptions Flagged for Human Review`,
          ...assumptions.map((a) => `- **[Needs Review]** ${a.statement}`),
        ]
      : []),
    ``,
    `## 11. Approved Deliverables`,
    deliverables.length
      ? deliverables.map((d) => `- [${d.completed ? 'x' : ' '}] ${d.title}`).join('\n')
      : '- None approved yet.',
    ``,
    `## 12. Project Constraints`,
    sections.constraints || 'Not specified',
    ``,
    `## 13. Acceptance Criteria`,
    sections.acceptanceCriteria || 'Not specified',
    ``,
    `## 14. Final Notes`,
    sections.finalNotes || 'Not specified',
  ].join('\n');
}

export function exportBriefToPdf(brief) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;
  const sections = buildEditableSections(brief);
  const analysis = brief?.analysis || {};

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  const titleLines = doc.splitTextToSize(sections.projectTitle || 'Project Brief', contentWidth);
  const safeTitleLines = titleLines.length > 0 ? titleLines : ['Project Brief'];
  const titleLineHeight = 22;
  const extraTitleHeight = Math.max(0, safeTitleLines.length - 1) * titleLineHeight;
  const bannerHeight = 108 + extraTitleHeight;

  // Navy header banner
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, bannerHeight, 'F');

  // Gold accent bar
  doc.setFillColor(...GOLD);
  doc.rect(0, bannerHeight - 4, pageWidth, 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...GOLD_LIGHT);
  doc.text('BriefReady', margin, 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(214, 224, 240);
  doc.text('Plan Better. Build Smarter.', pageWidth - margin, 34, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  safeTitleLines.forEach((line, index) => {
    doc.text(line, margin, 64 + index * titleLineHeight);
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(214, 224, 240);
  const dateStr = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
  const pct = analysis.completeness?.percentage ?? 0;
  doc.text(
    `${analysis.projectType || 'Project Brief'}  |  Date: ${dateStr}  |  Completeness Guide: ${pct}%`,
    margin,
    86 + extraTitleHeight
  );

  let y = bannerHeight + 24;

  const ensureSpace = (needed = 48) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 48;
    }
  };

  const addSectionHeading = (numLabel, title) => {
    ensureSpace(44);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...NAVY);
    doc.text(`${numLabel}. ${title}`, margin, y);
    y += 6;
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(1);
    doc.line(margin, y, margin + 110, y);
    y += 14;
  };

  const addWrappedParagraph = (text, opts = {}) => {
    const safeText = (text || 'Not specified').trim() || 'Not specified';
    doc.setFont('helvetica', opts.italic ? 'italic' : 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...(opts.muted ? TEXT_MUTED : TEXT_DARK));
    const lines = doc.splitTextToSize(safeText, contentWidth - (opts.indent || 0));
    for (const line of lines) {
      ensureSpace(18);
      doc.text(line, margin + (opts.indent || 0), y);
      y += 14;
    }
    y += 8;
  };

  // 1 & 2. Original Client Request
  addSectionHeading('1', 'Original Client Request (Preserved Verbatim)');
  const origLines = doc.splitTextToSize(`"${brief.rawText}"`, contentWidth - 20);
  const boxHeight = origLines.length * 14 + 18;
  ensureSpace(boxHeight + 10);
  doc.setFillColor(...BG_SUBTLE);
  doc.setDrawColor(228, 233, 242);
  doc.roundedRect(margin, y - 6, contentWidth, boxHeight, 6, 6, 'FD');
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(10);
  doc.setTextColor(...TEXT_DARK);
  origLines.forEach((line, idx) => {
    doc.text(line, margin + 10, y + 10 + idx * 14);
  });
  y += boxHeight + 14;

  // 3. Overview
  addSectionHeading('2', 'Project Overview');
  addWrappedParagraph(sections.overview);

  // 4. Objectives
  addSectionHeading('3', 'Objectives');
  addWrappedParagraph(sections.objectives);

  // 5-7. Requirements Table (Confirmed, Unclear, Missing)
  const confirmed = analysis.confirmed || [];
  const unclear = analysis.unclear || [];
  const missing = analysis.missing || [];
  const reqRows = [
    ...confirmed.map((c) => [
      c.answeredByClient ? 'CONFIRMED (Client)' : 'CONFIRMED',
      c.title,
      c.description || '-',
    ]),
    ...unclear.map((u) => ['UNCLEAR', u.title, u.description || u.reason || '-']),
    ...missing.map((m) => ['MISSING', m.title, m.description || m.why || '-']),
  ];

  addSectionHeading('4', 'Requirements Breakdown (Confirmed / Unclear / Missing)');
  if (reqRows.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Status', 'Requirement', 'Details']],
      body: reqRows,
      styles: { fontSize: 9, cellPadding: 6, textColor: TEXT_DARK, valign: 'top' },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 98, fontStyle: 'bold' },
        1: { cellWidth: 145, fontStyle: 'bold' },
      },
    });
    y = doc.lastAutoTable.finalY + 18;
  } else {
    addWrappedParagraph('No requirements recorded.');
  }

  // 8. Clarification Answers & 9. Pending Questions
  const questions = analysis.clarificationQuestions || [];
  const answeredQ = questions.filter((q) => q.status === 'answered');
  const pendingQ = questions.filter((q) => q.status !== 'answered');

  addSectionHeading('5', 'Clarification Answers');
  if (answeredQ.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Question', 'Client Answer', 'Status']],
      body: answeredQ.map((q) => [q.text, q.answer, 'ANSWERED BY CLIENT']),
      styles: { fontSize: 9, cellPadding: 6, textColor: TEXT_DARK },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255] },
      columnStyles: { 2: { cellWidth: 110, fontStyle: 'bold' } },
    });
    y = doc.lastAutoTable.finalY + 18;
  } else {
    addWrappedParagraph('No clarification questions answered yet.', { muted: true });
  }

  addSectionHeading('6', 'Pending Questions');
  if (pendingQ.length > 0) {
    pendingQ.forEach((q) => addWrappedParagraph(`[PENDING] ${q.text}`));
  } else {
    addWrappedParagraph('No pending questions remaining.', { muted: true });
  }

  // 10. Scope Warnings & Risks
  const warnings = analysis.scopeWarnings || [];
  addSectionHeading('7', 'Scope Warnings');
  if (warnings.length > 0) {
    warnings.forEach((w) => {
      const sev = String(w.severity || 'medium').toUpperCase();
      addWrappedParagraph(`[${sev}] ${w.message} — ${w.reason}`);
    });
  } else {
    addWrappedParagraph('No scope warnings flagged.', { muted: true });
  }

  const hiddenRequirements = analysis.hiddenRequirements || [];
  const dependencies = analysis.dependencies || [];
  const assumptions = analysis.assumptions || [];
  if (hiddenRequirements.length || dependencies.length || assumptions.length) {
    addSectionHeading('7b', 'Hidden Requirements, Dependencies & Assumptions');
    hiddenRequirements.forEach((h) =>
      addWrappedParagraph(`[HIDDEN REQUIREMENT] ${h.title} — ${h.description}`)
    );
    dependencies.forEach((d) =>
      addWrappedParagraph(`[DEPENDENCY] ${d.item} (Depends on: ${d.dependsOn})`)
    );
    assumptions.forEach((a) =>
      addWrappedParagraph(`[NEEDS HUMAN REVIEW] ${a.statement}`)
    );
  }

  // 11. Approved Deliverables
  const approvedDeliverables = (analysis.deliverables || []).filter(
    (d) => d.source === 'confirmed' || d.approved
  );
  addSectionHeading('8', 'Approved Deliverables');
  if (approvedDeliverables.length > 0) {
    approvedDeliverables.forEach((d) => {
      const box = d.completed ? '[x]' : '[ ]';
      const note = d.notes ? ` (${d.notes})` : '';
      addWrappedParagraph(`${box} ${d.title}${note}`);
    });
  } else {
    addWrappedParagraph('No deliverables approved yet.', { muted: true });
  }

  // 12. Constraints
  addSectionHeading('9', 'Project Constraints');
  addWrappedParagraph(sections.constraints || 'Not specified');

  // 13. Acceptance Criteria
  addSectionHeading('10', 'Acceptance Criteria');
  addWrappedParagraph(sections.acceptanceCriteria || 'Not specified');

  // 14. Final Notes
  addSectionHeading('11', 'Final Notes');
  addWrappedParagraph(sections.finalNotes || 'Not specified');

  // Page numbers & footer on every page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(228, 233, 242);
    doc.line(margin, pageHeight - 36, pageWidth - margin, pageHeight - 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...TEXT_MUTED);
    doc.text('Generated with BriefReady', margin, pageHeight - 22);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin, pageHeight - 22, {
      align: 'right',
    });
  }

  const slug = sections.projectTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  doc.save(`${slug || 'project-brief'}-briefready.pdf`);
}
