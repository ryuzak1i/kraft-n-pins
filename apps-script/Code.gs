// ============================================================
// kraft n' pins — Order Form Web App (paste into Apps Script)
// ============================================================

const NOTIFY_EMAIL = "kraftnpins@gmail.com";
const SHEET_NAME = "2026 orders";
const FIRST_DATA_ROW = 83;

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const cust = data.customer || {};
    const imagesData = data.images || [];
    const uploadMethod = data.uploadMethod || "images";
    const driveLink = (data.driveLink || "").trim();
    const paymentRaw = String(cust.payment || "Cash");

    // 1. Group items by Size + Type + Holo
    const aggregated = {};
    let totalAmountVal = 0;
    (data.items || []).forEach(item => {
      const key = `${item.size}-${item.type}-${item.isHolo ? 'Rainbow' : 'Normal'}`;
      if (!aggregated[key]) {
        aggregated[key] = { size: item.size, type: item.type, isHolo: !!item.isHolo, count: 0, amount: 0 };
      }
      aggregated[key].count += Number(item.count) || 0;
      aggregated[key].amount += Number(item.price) || 0;
      totalAmountVal += Number(item.price) || 0;
    });

    // 2. WRITE TO SHEET FIRST (errors here never block the email or the customer)
    let sheetError = "";
    try {
      writeOrderToSheet_(aggregated, cust, paymentRaw);
    } catch (sheetErr) {
      sheetError = sheetErr.toString();
      console.error("Sheet write failed: " + sheetError);
    }

    // 3. SEND EMAIL
    sendOrderEmail_(data, cust, aggregated, totalAmountVal, imagesData, uploadMethod, driveLink, paymentRaw, sheetError);

    return jsonOut_({ status: "success", sheetWarning: sheetError || null });
  } catch (error) {
    console.error("doPost failed: " + error.toString() + "\n" + (error.stack || ""));
    return jsonOut_({ status: "error", message: error.toString() });
  }
}

// ------------------------------------------------------------
// SHEET LOGIC
// ------------------------------------------------------------
function writeOrderToSheet_(aggregated, cust, paymentRaw) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000); // prevents two simultaneous orders from writing the same row

  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    if (!sheet) throw new Error(`Sheet tab "${SHEET_NAME}" not found`);

    const dateReceived = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "MMM d");
    const firstName = String(cust.name || "").trim().split(' ')[0];

    // Find first empty row in Column A starting at FIRST_DATA_ROW
    let maxRows = sheet.getMaxRows();
    if (maxRows < FIRST_DATA_ROW) {
      sheet.insertRowsAfter(maxRows, FIRST_DATA_ROW - maxRows + 10);
      maxRows = sheet.getMaxRows();
    }
    const columnA = sheet.getRange(FIRST_DATA_ROW, 1, maxRows - FIRST_DATA_ROW + 1, 1).getValues();
    let targetRow = -1;
    for (let i = 0; i < columnA.length; i++) {
      if (columnA[i][0] === "" || columnA[i][0] === null) {
        targetRow = FIRST_DATA_ROW + i;
        break;
      }
    }
    if (targetRow === -1) {
      sheet.insertRowsAfter(maxRows, 20);
      targetRow = maxRows + 1;
    }

    Object.values(aggregated).forEach(group => {
      // Match each value to the dropdown option that actually exists in that cell
      const mode   = matchDropdown_(sheet, targetRow, 6, paymentRaw.toUpperCase());
      const addOn  = matchDropdown_(sheet, targetRow, 5, group.isHolo ? "RAINBOW" : "NORMAL");
      const pinSt  = matchDropdown_(sheet, targetRow, 7, "NOT MADE");
      const paySt  = matchDropdown_(sheet, targetRow, 8, "NOT PAID");

      const newRowData = [
        dateReceived,          // A: DATE RECEIVED
        firstName,             // B: CUSTOMER
        group.count,           // C: QTY
        `${group.size} MM`,    // D: TYPE
        addOn,                 // E: ADD-ON
        mode,                  // F: MODE
        pinSt,                 // G: PIN STATUS
        paySt,                 // H: PAYMENT STATUS
        group.amount           // I: AMOUNT
      ];

      sheet.getRange(targetRow, 1, 1, 9).setValues([newRowData]);
      sheet.getRange(targetRow, 9).setNumberFormat("[$₱] #,##0.00");
      targetRow++;
    });

    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

// Returns the exact dropdown option matching `value` (ignores case, spaces, dashes).
// e.g. "GCASH" will match a dropdown option "GCash", "G-Cash", or "GCASH".
function matchDropdown_(sheet, row, col, value) {
  const rule = sheet.getRange(row, col).getDataValidation();
  if (!rule) return value;

  const type = rule.getCriteriaType();
  const criteria = rule.getCriteriaValues();
  let options = [];

  if (type === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) {
    options = criteria[0] || [];
  } else if (type === SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE) {
    options = criteria[0].getValues().flat().filter(v => v !== "");
  } else {
    return value;
  }

  const norm = v => String(v).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const match = options.find(opt => norm(opt) === norm(value));
  if (!match) {
    console.warn(`No dropdown match for "${value}" in column ${col}. Options: ${options.join(", ")}`);
  }
  return match !== undefined ? match : value;
}

// ------------------------------------------------------------
// EMAIL LOGIC
// ------------------------------------------------------------
function sendOrderEmail_(data, cust, aggregated, totalAmountVal, imagesData, uploadMethod, driveLink, paymentRaw, sheetError) {
  const escapeHtml = (str) => String(str == null ? "" : str)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const pinsListHtml = Object.values(aggregated).map(group => {
    const holoPrice = group.isHolo ? (6 * group.count) : 0;
    const typeLabel = group.isHolo ? "Holographic: + ₱" + holoPrice : "";
    return `
      <div style="margin-bottom: 12px; border-bottom: 1px dashed #eee; padding-bottom: 10px;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td align="left" style="color: #4a2711; font-family: Arial, sans-serif; font-weight: bold; font-size: 15px;">
              ${escapeHtml(group.size)}mm [${escapeHtml(group.type)}]
            </td>
            <td align="right" style="color: #333; font-family: Arial, sans-serif; font-weight: bold; font-size: 15px; white-space: nowrap;">
              ₱${group.amount}
            </td>
          </tr>
        </table>
        <div style="color: #777; font-size: 13px; font-family: Arial, sans-serif; margin-top: 4px;">Quantity: ${group.count}</div>
        ${typeLabel ? `<div style="color: #a55166; font-size: 13px; font-family: Arial, sans-serif; margin-top: 2px;">${typeLabel}</div>` : ''}
      </div>`;
  }).join('');

  // Attachments (only when images were uploaded)
  const attachments = [];
  if (uploadMethod !== "drive_link") {
    imagesData.forEach(img => {
      attachments.push(Utilities.newBlob(
        Utilities.base64Decode(img.base64),
        img.mimeType,
        `SIZE - ${img.size}mm (${img.filename})`
      ));
    });
  }

  // Design row
  let designRowHtml;
  if (uploadMethod === "drive_link" && driveLink) {
    const safeLink = escapeHtml(driveLink);
    designRowHtml = `
      <tr>
        <td width="140" align="left" valign="middle" style="color: #777; font-weight: bold; font-size: 13px; border-top: 1px solid #eee; padding: 20px 0;">Design Link</td>
        <td align="left" valign="middle" style="font-size: 14px; border-top: 1px solid #eee; padding: 20px 0; word-break: break-all;">
          <a href="${safeLink}" target="_blank" style="color: #1e88e5; font-weight: bold; text-decoration: underline;">Open Google Drive Designs</a>
          <div style="color: #777; font-size: 12px; margin-top: 4px;">${safeLink}</div>
        </td>
      </tr>`;
  } else {
    designRowHtml = `
      <tr>
        <td width="140" align="left" valign="middle" style="color: #777; font-weight: bold; font-size: 13px; border-top: 1px solid #eee; padding: 20px 0;">Designs</td>
        <td align="left" valign="middle" style="color: #333; font-size: 14px; border-top: 1px solid #eee; padding: 20px 0;">${attachments.length} image(s) attached to this email</td>
      </tr>`;
  }

  // Payment badge
  const isGcash = paymentRaw.toUpperCase().replace(/[^A-Z]/g, "") === "GCASH";
  const payBadge = isGcash
    ? `<span style="background-color: #e3f2fd; color: #1e88e5; padding: 4px 10px; border-radius: 4px; font-weight: bold; border: 1px solid #bbdefb; font-size: 13px; font-family: Arial, sans-serif;">GCash</span>`
    : `<span style="background-color: #e8f5e9; color: #4caf50; padding: 4px 10px; border-radius: 4px; font-weight: bold; border: 1px solid #c8e6c9; font-size: 13px; font-family: Arial, sans-serif;">Cash</span>`;

  const rushNotification = data.isRush ? `
    <div style="background-color: #fffde7; border: 2px dashed #f57f17; padding: 15px; border-radius: 8px; text-align: center; color: #e65100; font-weight: bold; font-family: Arial, sans-serif; font-size: 15px; margin-bottom: 25px;">
      ⚡ 🚨 RUSH ORDER REQUEST 🚨 ⚡
    </div>` : "";

  // Warns YOU (not the customer) if the sheet row could not be written
  const sheetWarningHtml = sheetError ? `
    <div style="background-color: #ffebee; border: 2px solid #e53935; padding: 12px; border-radius: 8px; color: #b71c1c; font-family: Arial, sans-serif; font-size: 13px; margin-bottom: 20px;">
      ⚠️ This order could NOT be added to the "${SHEET_NAME}" sheet automatically. Please add it manually.<br>
      <span style="color:#777;">Reason: ${escapeHtml(sheetError)}</span>
    </div>` : "";

  const emailHtmlBody = `
    <div style="background-color: #f5f5f5; padding: 30px 15px; font-family: Arial, sans-serif;">
      <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.08); border-top: 8px solid #e988a0;">
        <div style="padding: 30px 24px;">
          <h2 style="color: #e988a0; margin-top: 0; margin-bottom: 20px; font-size: 24px; font-family: Arial, sans-serif; border-bottom: 1px solid #eee; padding-bottom: 15px;">kraft n' pins Order 🌸</h2>
          ${sheetWarningHtml}
          ${rushNotification}
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 25px;">
            <tr>
              <td width="140" align="left" valign="top" style="color: #777; font-weight: bold; font-size: 13px; padding-top: 2px;">Pins Ordered</td>
              <td align="left" valign="top">
                ${pinsListHtml}
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top: 1px solid #eee; margin-top: 12px; padding-top: 12px;">
                  <tr>
                    <td align="left" style="color: #555; font-size: 15px; font-weight: bold;">Total:</td>
                    <td align="right" style="color: #4a2711; font-size: 18px; font-weight: bold; white-space: nowrap;">₱${totalAmountVal}</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="140" align="left" valign="middle" style="color: #777; font-weight: bold; font-size: 13px; border-top: 1px solid #eee; padding: 20px 0;">Payment Method</td>
              <td align="left" valign="middle" style="border-top: 1px solid #eee; padding: 20px 0;">${payBadge}</td>
            </tr>
            ${designRowHtml}
            <tr>
              <td width="140" align="left" valign="middle" style="color: #777; font-weight: bold; font-size: 13px; border-top: 1px solid #eee; padding: 20px 0;">Recipient Name</td>
              <td align="left" valign="middle" style="color: #333; font-size: 15px; border-top: 1px solid #eee; padding: 20px 0;">${escapeHtml(cust.name)}</td>
            </tr>
            <tr>
              <td width="140" align="left" valign="middle" style="color: #777; font-weight: bold; font-size: 13px; border-top: 1px solid #eee; padding: 20px 0;">Instagram</td>
              <td align="left" valign="middle" style="color: #1e88e5; font-size: 15px; border-top: 1px solid #eee; padding: 20px 0;">${escapeHtml(cust.ig)}</td>
            </tr>
            <tr>
              <td width="140" align="left" valign="middle" style="color: #777; font-weight: bold; font-size: 13px; border-top: 1px solid #eee; padding: 20px 0;">Phone Number</td>
              <td align="left" valign="middle" style="color: #333; font-size: 15px; border-top: 1px solid #eee; padding: 20px 0;">${escapeHtml(cust.phone)}</td>
            </tr>
          </table>
        </div>
      </div>
    </div>`;

  const subjectLine = data.isRush
    ? `🚨 RUSH ORDER - New Order from ${cust.name}! ⚡`
    : `New Order from ${cust.name}!`;

  const mailOptions = { to: NOTIFY_EMAIL, subject: subjectLine, htmlBody: emailHtmlBody };
  if (attachments.length > 0) mailOptions.attachments = attachments;
  MailApp.sendEmail(mailOptions);
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ------------------------------------------------------------
// MANUAL TEST — select "testGCashOrder" in the toolbar and click Run
// ------------------------------------------------------------
function testGCashOrder() {
  const fakeEvent = {
    postData: {
      contents: JSON.stringify({
        items: [{ size: "25", type: "Solo (1)", count: 1, isHolo: false, price: 15 }],
        uploadMethod: "drive_link",
        driveLink: "https://drive.google.com/drive/folders/test",
        images: [],
        customer: { name: "Test User", ig: "@test", phone: "09123456789", payment: "GCash" },
        isRush: false
      })
    }
  };
  const res = doPost(fakeEvent);
  console.log(res.getContent());
}
