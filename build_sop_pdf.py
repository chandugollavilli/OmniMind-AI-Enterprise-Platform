import os
import sys
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfgen import canvas

class CleanNumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_page_decorations(self, page_count):
        self.saveState()
        self.setFont("Helvetica-Bold", 8)
        self.setFillColor(colors.HexColor("#64748B"))

        # Running Header (pages > 1)
        if self._pageNumber > 1:
            self.drawString(54, 750, "OMNIMIND AI — STANDARD OPERATING PROCEDURE (SOP-OMNIMIND-101)")
            self.setStrokeColor(colors.HexColor("#E2E8F0"))
            self.setLineWidth(0.75)
            self.line(54, 742, 558, 742)

        # Running Footer (all pages)
        self.setFont("Helvetica", 8)
        self.drawString(54, 36, "CONFIDENTIAL — FOR INTERNAL OPERATIONAL USE ONLY")
        page_str = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(558, 36, page_str)
        self.setStrokeColor(colors.HexColor("#E2E8F0"))
        self.setLineWidth(0.75)
        self.line(54, 48, 558, 48)

        self.restoreState()

def build_pdf(output_filename):
    doc = SimpleDocTemplate(
        output_filename,
        pagesize=letter,
        leftMargin=54,
        rightMargin=54,
        topMargin=60,
        bottomMargin=60
    )

    styles = getSampleStyleSheet()

    # Clean Typography Styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Title'],
        fontName='Helvetica-Bold',
        fontSize=22,
        leading=26,
        textColor=colors.HexColor("#0F172A"),
        alignment=0,
        spaceAfter=4
    )

    subtitle_style = ParagraphStyle(
        'DocSubTitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=11,
        leading=15,
        textColor=colors.HexColor("#475569"),
        spaceAfter=12
    )

    h1_style = ParagraphStyle(
        'H1_Clean',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=13,
        leading=16,
        textColor=colors.HexColor("#4F46E5"),
        spaceBefore=14,
        spaceAfter=6,
        keepWithNext=True
    )

    h2_style = ParagraphStyle(
        'H2_Clean',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=10.5,
        leading=14,
        textColor=colors.HexColor("#1E293B"),
        spaceBefore=8,
        spaceAfter=4,
        keepWithNext=True
    )

    body_style = ParagraphStyle(
        'Body_Clean',
        parent=styles['BodyText'],
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#334155"),
        spaceAfter=5
    )

    bullet_style = ParagraphStyle(
        'Bullet_Clean',
        parent=body_style,
        leftIndent=12,
        firstLineIndent=-8,
        spaceAfter=3
    )

    code_style = ParagraphStyle(
        'Code_Clean',
        parent=styles['Normal'],
        fontName='Courier',
        fontSize=8,
        leading=10.5,
        textColor=colors.HexColor("#0F172A"),
        backColor=colors.HexColor("#F8FAFC"),
        borderColor=colors.HexColor("#E2E8F0"),
        borderWidth=0.5,
        borderPadding=5,
        spaceBefore=3,
        spaceAfter=6
    )

    story = []

    # Title & Divider
    story.append(Paragraph("OmniMind AI — Standard Operating Procedure", title_style))
    story.append(Paragraph("System Architecture, Daily Operations, Security & Incident Runbooks", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#4F46E5"), spaceAfter=12))

    # Control Metadata Header Table
    meta_table_data = [
        [Paragraph("<b>Document Control ID:</b>", body_style), Paragraph("SOP-OMNIMIND-101", body_style), Paragraph("<b>Effective Date:</b>", body_style), Paragraph("July 26, 2026", body_style)],
        [Paragraph("<b>Version:</b>", body_style), Paragraph("1.0.0 (General Availability)", body_style), Paragraph("<b>Classification:</b>", body_style), Paragraph("Enterprise Operational Standard", body_style)],
        [Paragraph("<b>Target Audience:</b>", body_style), Paragraph("DevOps, SRE, SysAdmins, Security", body_style), Paragraph("<b>Platform Engine:</b>", body_style), Paragraph("ReAct Agent Runtime / Node.js / Postgres", body_style)]
    ]
    t_meta = Table(meta_table_data, colWidths=[110, 140, 100, 154])
    t_meta.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#F8FAFC")),
        ('BOX', (0,0), (-1,-1), 0.75, colors.HexColor("#CBD5E1")),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#E2E8F0")),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t_meta)
    story.append(Spacer(1, 10))

    # 1. System Overview & Architecture
    story.append(Paragraph("1. System Overview & Core Architecture", h1_style))
    story.append(Paragraph("OmniMind AI is a multi-tenant enterprise AI Operating System powered by a ReAct Autonomous Agent Runtime, PostgreSQL storage, Redis Sentinel cache, BullMQ queues, and OpenTelemetry observability.", body_style))

    arch_data = [
        [Paragraph("<b>Layer</b>", body_style), Paragraph("<b>Technology</b>", body_style), Paragraph("<b>Operational Function</b>", body_style)],
        [Paragraph("<b>Edge Proxy</b>", body_style), Paragraph("Nginx / TLS 1.3 / OWASP Headers", body_style), Paragraph("SSL termination, rate limiting, SSE streaming proxying", body_style)],
        [Paragraph("<b>API Gateway</b>", body_style), Paragraph("Node.js 20 / Express / TypeScript", body_style), Paragraph("JWT Auth, RBAC enforcement, REST endpoints, JSON validation", body_style)],
        [Paragraph("<b>Agent Engine</b>", body_style), Paragraph("ReAct Planner / Tool Registry", body_style), Paragraph("Decomposes goals, coordinates dynamic tool execution loops", body_style)],
        [Paragraph("<b>Database</b>", body_style), Paragraph("PostgreSQL 16 + PgBouncer Pool", body_style), Paragraph("Multi-tenant storage, indexed vector embeddings, audit logs", body_style)],
        [Paragraph("<b>Cache Store</b>", body_style), Paragraph("Redis Sentinel Cluster / LRU Cache", body_style), Paragraph("Key-value caching, distributed locking, token blacklists", body_style)],
        [Paragraph("<b>Worker Pool</b>", body_style), Paragraph("BullMQ Queue Worker Pool", body_style), Paragraph("Asynchronous vector processing, connector syncs, notifications", body_style)]
    ]
    t_arch = Table(arch_data, colWidths=[90, 160, 254])
    t_arch.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#4F46E5")),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('BOX', (0,0), (-1,-1), 0.75, colors.HexColor("#CBD5E1")),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#E2E8F0")),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t_arch)
    story.append(Spacer(1, 10))

    # 2. Daily Operational Health Check SOP
    story.append(Paragraph("2. Daily Operational Health Check SOP", h1_style))
    story.append(Paragraph("Perform the following verification commands every 24 hours to ensure 100% service uptime:", body_style))

    story.append(Paragraph("<b>Step 1: Check System Health Probe</b>", h2_style))
    story.append(Paragraph("curl -s http://localhost:5000/health | jq .", code_style))
    story.append(Paragraph("<i>Verification:</i> Response must show <code>\"status\": \"healthy\"</code> and database/redis status as <code>\"HEALTHY\"</code>.", body_style))

    story.append(Paragraph("<b>Step 2: Verify Readiness &amp; Liveness Probes</b>", h2_style))
    story.append(Paragraph("curl -s http://localhost:5000/readiness &amp;&amp; curl -s http://localhost:5000/liveness", code_style))
    story.append(Paragraph("<i>Verification:</i> Must return HTTP 200 OK with status <code>READY</code> and <code>ALIVE</code>.", body_style))

    story.append(Paragraph("<b>Step 3: Inspect Prometheus Telemetry Metrics</b>", h2_style))
    story.append(Paragraph("curl -s http://localhost:5000/metrics | grep omnimind_http_requests_total", code_style))

    story.append(Spacer(1, 10))

    # 3. Environment Launch Procedures
    story.append(Paragraph("3. Environment Startup & Launch SOP", h1_style))
    story.append(Paragraph("<b>A. Local Development Startup Sequence:</b>", h2_style))
    story.append(Paragraph("# 1. Configure local Node 20 PATH<br/>$env:PATH = \"c:\\Users\\FCI\\Desktop\\omnimind\\node\\node-v20.11.0-win-x64;\" + $env:PATH<br/><br/># 2. Launch Backend API Gateway (Port 5000)<br/>cd c:\\Users\\FCI\\Desktop\\omnimind\\backend &amp;&amp; npm run dev<br/><br/># 3. Launch Frontend Web App (Port 5173)<br/>cd c:\\Users\\FCI\\Desktop\\omnimind\\frontend &amp;&amp; npm run dev", code_style))

    story.append(Paragraph("<b>B. Production Docker Container Launch:</b>", h2_style))
    story.append(Paragraph("docker-compose -f docker-compose.prod.yml up -d --build", code_style))

    story.append(Spacer(1, 10))

    # 4. Security & Secret Rotation
    story.append(Paragraph("4. Enterprise Security & Secret Rotation SOP", h1_style))
    story.append(Paragraph("OmniMind AI enforces OWASP ASVS compliance, AES-256-GCM envelope encryption for secret vault items, and prompt injection defense scanning.", body_style))
    story.append(Paragraph("<b>90-Day Master Key Rotation Protocol:</b>", h2_style))
    story.append(Paragraph("1. Generate new 32-byte master key: <code>node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"</code><br/>"
                           "2. Update <code>VAULT_MASTER_KEY</code> and <code>JWT_SECRET</code> in production configuration.<br/>"
                           "3. Perform rolling container restart: <code>docker-compose -f docker-compose.prod.yml restart backend</code>", bullet_style))

    story.append(Spacer(1, 10))

    # 5. Incident Management & Escalation Runbook
    story.append(Paragraph("5. Incident Management & Escalation SOP", h1_style))
    sla_data = [
        [Paragraph("<b>Severity</b>", body_style), Paragraph("<b>Definition</b>", body_style), Paragraph("<b>Response SLA</b>", body_style), Paragraph("<b>Resolution SLA</b>", body_style), Paragraph("<b>Action Protocol</b>", body_style)],
        [Paragraph("<b>P1 - Critical</b>", body_style), Paragraph("Core API Gateway or Primary Database down", body_style), Paragraph("&lt; 15 Mins", body_style), Paragraph("&lt; 2 Hours", body_style), Paragraph("Page SRE Lead; initiate DB restore runbook", body_style)],
        [Paragraph("<b>P2 - Major</b>", body_style), Paragraph("LLM gateway timeout or worker queue stalled", body_style), Paragraph("&lt; 30 Mins", body_style), Paragraph("&lt; 4 Hours", body_style), Paragraph("Failover AI router; scale BullMQ workers", body_style)],
        [Paragraph("<b>P3 - Minor</b>", body_style), Paragraph("UI non-blocking glitch or minor sync lag", body_style), Paragraph("&lt; 2 Hours", body_style), Paragraph("&lt; 24 Hours", body_style), Paragraph("Log bug ticket for next patch release", body_style)]
    ]
    t_sla = Table(sla_data, colWidths=[70, 130, 80, 80, 144])
    t_sla.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#0F172A")),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('BOX', (0,0), (-1,-1), 0.75, colors.HexColor("#CBD5E1")),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#E2E8F0")),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t_sla)

    story.append(Spacer(1, 10))

    # 6. Backup & Disaster Recovery
    story.append(Paragraph("6. Backup & Disaster Recovery (DR) SOP", h1_style))
    story.append(Paragraph("<b>Daily Automated PostgreSQL Backup:</b>", h2_style))
    story.append(Paragraph("pg_dump -h postgres.internal -U omnimind_admin -d omnimind_prod_db -F c -b -v -f /backups/omnimind_backup_$(date +%Y%m%d_%H%M%S).dump", code_style))

    story.append(Paragraph("<b>Emergency Database Restore Runbook:</b>", h2_style))
    story.append(Paragraph("1. Stop worker pool: <code>docker-compose -f docker-compose.prod.yml stop worker</code><br/>"
                           "2. Execute pg_restore: <code>pg_restore -h postgres.internal -U omnimind_admin -d omnimind_prod_db -v -c /backups/omnimind_backup_latest.dump</code><br/>"
                           "3. Run schema migrations: <code>npx prisma migrate deploy</code><br/>"
                           "4. Restart worker pool: <code>docker-compose -f docker-compose.prod.yml start worker</code>", bullet_style))

    doc.build(story, canvasmaker=CleanNumberedCanvas)
    print(f"Successfully generated clean SOP PDF at: {output_filename}")

if __name__ == '__main__':
    target = sys.argv[1] if len(sys.argv) > 1 else 'omnimind_sop_v1.0.pdf'
    build_pdf(target)
