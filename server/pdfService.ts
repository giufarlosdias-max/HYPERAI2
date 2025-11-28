import PDFDocument from "pdfkit";
import type { Invoice, InvoiceItem, Buyer, Office, OfficeSettings } from "@shared/schema";

interface InvoiceData {
  invoice: Invoice;
  items: InvoiceItem[];
  buyer: Buyer;
  office: Office;
  settings?: OfficeSettings;
}

export function generateInvoicePDF(data: InvoiceData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const { invoice, items, buyer, office, settings } = data;
      const doc = new PDFDocument({ size: "A4", margin: 50 });
      const chunks: Buffer[] = [];

      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const primaryColor = settings?.primaryColor || "#2563eb";
      const logoUrl = settings?.logoUrl;
      
      let headerTextStartY = 50;
      
      if (logoUrl && logoUrl.startsWith('data:image')) {
        try {
          const base64Data = logoUrl.split(',')[1];
          const imageBuffer = Buffer.from(base64Data, 'base64');
          doc.image(imageBuffer, 50, 45, { width: 60, height: 60 });
          headerTextStartY = 55;
          
          doc
            .fillColor(primaryColor)
            .fontSize(22)
            .font("Helvetica-Bold")
            .text(office.name || "Company Name", 120, headerTextStartY);
        } catch (e) {
          doc
            .fillColor(primaryColor)
            .fontSize(28)
            .font("Helvetica-Bold")
            .text(office.name || "Company Name", 50, 50);
        }
      } else {
        doc
          .fillColor(primaryColor)
          .fontSize(28)
          .font("Helvetica-Bold")
          .text(office.name || "Company Name", 50, 50);
      }

      doc
        .fillColor("#666666")
        .fontSize(10)
        .font("Helvetica")
        .text(office.address || "", 50, 85)
        .text(office.email || "", 50, 100)
        .text(office.phone || "", 50, 115);

      doc
        .fillColor(primaryColor)
        .fontSize(24)
        .font("Helvetica-Bold")
        .text("INVOICE", 400, 50, { align: "right" });

      doc
        .fillColor("#333333")
        .fontSize(10)
        .font("Helvetica")
        .text(`Invoice #: ${invoice.invoiceNumber}`, 400, 80, { align: "right" })
        .text(`Date: ${invoice.issueDate ? new Date(invoice.issueDate).toLocaleDateString() : "N/A"}`, 400, 95, { align: "right" })
        .text(`Due: ${invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : "On Receipt"}`, 400, 110, { align: "right" });

      const statusColors: Record<string, string> = {
        paid: "#16a34a",
        open: "#2563eb",
        pending: "#f59e0b",
        overdue: "#dc2626",
      };
      const statusColor = statusColors[invoice.status] || "#666666";
      
      doc
        .fillColor(statusColor)
        .fontSize(12)
        .font("Helvetica-Bold")
        .text(invoice.status.toUpperCase(), 400, 130, { align: "right" });

      doc
        .fillColor(primaryColor)
        .fontSize(12)
        .font("Helvetica-Bold")
        .text("Bill To:", 50, 160);

      doc
        .fillColor("#333333")
        .fontSize(10)
        .font("Helvetica")
        .text(buyer.name, 50, 178)
        .text(buyer.email || "", 50, 193)
        .text(buyer.phone || "", 50, 208)
        .text(buyer.address || "", 50, 223);

      const tableTop = 280;
      const tableWidth = 495;
      
      doc
        .fillColor(primaryColor)
        .rect(50, tableTop, tableWidth, 25)
        .fill();

      doc
        .fillColor("#ffffff")
        .fontSize(10)
        .font("Helvetica-Bold")
        .text("Description", 60, tableTop + 8)
        .text("Qty", 320, tableTop + 8, { width: 50, align: "center" })
        .text("Unit Price", 380, tableTop + 8, { width: 70, align: "right" })
        .text("Total", 460, tableTop + 8, { width: 70, align: "right" });

      let yPosition = tableTop + 35;
      
      items.forEach((item, index) => {
        if (index % 2 === 0) {
          doc
            .fillColor("#f8fafc")
            .rect(50, yPosition - 5, tableWidth, 25)
            .fill();
        }

        doc
          .fillColor("#333333")
          .fontSize(10)
          .font("Helvetica")
          .text(item.description, 60, yPosition, { width: 250 })
          .text(parseFloat(item.quantity).toString(), 320, yPosition, { width: 50, align: "center" })
          .text(`$${parseFloat(item.unitPrice).toFixed(2)}`, 380, yPosition, { width: 70, align: "right" })
          .text(`$${parseFloat(item.total).toFixed(2)}`, 460, yPosition, { width: 70, align: "right" });

        yPosition += 25;
      });

      yPosition += 20;
      
      doc
        .strokeColor("#e2e8f0")
        .lineWidth(1)
        .moveTo(350, yPosition)
        .lineTo(545, yPosition)
        .stroke();

      yPosition += 15;

      const subtotal = parseFloat(invoice.subtotal || "0");
      const tax = parseFloat(invoice.tax || "0");
      const total = parseFloat(invoice.total);

      doc
        .fillColor("#666666")
        .fontSize(10)
        .font("Helvetica")
        .text("Subtotal:", 350, yPosition)
        .text(`$${subtotal.toFixed(2)}`, 460, yPosition, { width: 70, align: "right" });

      yPosition += 18;
      
      doc
        .text("Tax:", 350, yPosition)
        .text(`$${tax.toFixed(2)}`, 460, yPosition, { width: 70, align: "right" });

      yPosition += 20;
      
      doc
        .fillColor(primaryColor)
        .rect(350, yPosition - 5, 195, 25)
        .fill();

      doc
        .fillColor("#ffffff")
        .fontSize(12)
        .font("Helvetica-Bold")
        .text("Total:", 360, yPosition)
        .text(`$${total.toFixed(2)}`, 460, yPosition, { width: 70, align: "right" });

      if (invoice.notes) {
        yPosition += 50;
        
        doc
          .fillColor(primaryColor)
          .fontSize(12)
          .font("Helvetica-Bold")
          .text("Notes:", 50, yPosition);

        doc
          .fillColor("#666666")
          .fontSize(10)
          .font("Helvetica")
          .text(invoice.notes, 50, yPosition + 18, { width: 300 });
      }

      const footerText = settings?.footerText || "Thank you for your business!";
      
      doc
        .fillColor("#999999")
        .fontSize(9)
        .font("Helvetica")
        .text(footerText, 50, 750, { align: "center", width: 495 });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
