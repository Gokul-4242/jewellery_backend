const nodemailer = require('nodemailer');
const Enquiry = require('../models/Enquiry');
const logger = require('../utils/logger');

// ─── Transporter ────────────────────────────────────────────────────────────
const createTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS   // Gmail App Password
    }
  });
};

// ─── Helper: Admin Notification Email ───────────────────────────────────────
const buildAdminEmailHtml = (enquiry) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #0d0d0d; color: #e5e5e5; margin: 0; padding: 0; }
    .wrapper { max-width: 600px; margin: 0 auto; background: #1a1a1a; border-radius: 12px; overflow: hidden; border: 1px solid rgba(212,175,55,0.3); }
    .header { background: linear-gradient(135deg, #1a1a1a 0%, #2a2418 100%); padding: 32px 40px; border-bottom: 1px solid rgba(212,175,55,0.2); }
    .header h1 { margin: 0; color: #D4AF37; font-size: 22px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; }
    .header p  { margin: 6px 0 0; color: #aaa; font-size: 13px; }
    .badge { display: inline-block; background: rgba(212,175,55,0.15); border: 1px solid rgba(212,175,55,0.4); color: #D4AF37; padding: 4px 14px; border-radius: 20px; font-size: 12px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; margin-top: 10px; }
    .body { padding: 32px 40px; }
    .field { margin-bottom: 22px; }
    .label { font-size: 11px; color: #D4AF37; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 6px; }
    .value { font-size: 15px; color: #fff; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08); border-radius: 8px; padding: 12px 16px; word-break: break-word; }
    .message-value { white-space: pre-wrap; line-height: 1.7; }
    .footer { padding: 20px 40px; border-top: 1px solid rgba(255,255,255,0.07); text-align: center; color: #555; font-size: 12px; }
    .reply-btn { display: inline-block; margin-top: 24px; padding: 14px 32px; background: #D4AF37; color: #0d0d0d; font-weight: 700; font-size: 14px; letter-spacing: 1px; text-transform: uppercase; text-decoration: none; border-radius: 8px; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <h1>VGH Jewellers</h1>
      <p>New Consultation Request</p>
      <span class="badge">🔔 New Enquiry</span>
    </div>
    <div class="body">
      <div class="field"><div class="label">Full Name</div><div class="value">${enquiry.fullName}</div></div>
      <div class="field"><div class="label">Email</div><div class="value"><a href="mailto:${enquiry.email}" style="color:#D4AF37;">${enquiry.email}</a></div></div>
      <div class="field"><div class="label">Phone / WhatsApp</div><div class="value"><a href="tel:${enquiry.phone}" style="color:#D4AF37;">${enquiry.phone}</a></div></div>
      <div class="field"><div class="label">Inquiry Type</div><div class="value">${enquiry.inquiryType}</div></div>
      <div class="field"><div class="label">Message</div><div class="value message-value">${enquiry.message}</div></div>
      <div style="text-align:center;">
        <a href="mailto:${enquiry.email}?subject=Re: Your VGH Jewellers Enquiry – ${enquiry.inquiryType}&body=Dear ${enquiry.fullName},%0A%0AThank you for reaching out to VGH Jewellers.%0A%0A" class="reply-btn">Reply to Customer</a>
      </div>
    </div>
    <div class="footer">VGH Jewellers · Ammasimadam Street, Meenakshipuram, Nagercoil-629001 · vghjewellers@gmail.com</div>
  </div>
</body>
</html>
`;

// ─── Helper: Customer Acknowledgement Email ──────────────────────────────────
const buildCustomerEmailHtml = (enquiry) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #0d0d0d; color: #e5e5e5; margin: 0; padding: 0; }
    .wrapper { max-width: 600px; margin: 0 auto; background: #1a1a1a; border-radius: 12px; overflow: hidden; border: 1px solid rgba(212,175,55,0.3); }
    .header { background: linear-gradient(135deg, #1a1a1a 0%, #2a2418 100%); padding: 32px 40px; border-bottom: 1px solid rgba(212,175,55,0.2); text-align: center; }
    .header h1 { margin: 0; color: #D4AF37; font-size: 26px; font-weight: 700; letter-spacing: 3px; }
    .header p  { margin: 8px 0 0; color: #aaa; font-size: 13px; letter-spacing: 1px; }
    .body { padding: 36px 40px; }
    .greeting { font-size: 18px; color: #fff; margin-bottom: 16px; }
    .body p { color: #bbb; line-height: 1.8; margin: 0 0 16px; font-size: 15px; }
    .summary-box { background: rgba(212,175,55,0.07); border: 1px solid rgba(212,175,55,0.2); border-radius: 10px; padding: 20px 24px; margin: 24px 0; }
    .summary-box .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.05); font-size: 14px; }
    .summary-box .row:last-child { border-bottom: none; }
    .row .key { color: #D4AF37; font-weight: 600; }
    .row .val { color: #ddd; }
    .divider { border: none; border-top: 1px solid rgba(255,255,255,0.07); margin: 28px 0; }
    .contact-info { background: rgba(255,255,255,0.03); border-radius: 8px; padding: 16px 20px; font-size: 14px; color: #aaa; text-align: center; }
    .contact-info a { color: #D4AF37; text-decoration: none; }
    .footer { padding: 20px 40px; border-top: 1px solid rgba(255,255,255,0.07); text-align: center; color: #555; font-size: 12px; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <h1>VGH JEWELLERS</h1>
      <p>Crafted with care, delivered with love</p>
    </div>
    <div class="body">
      <p class="greeting">Dear ${enquiry.fullName},</p>
      <p>Thank you for reaching out to <strong style="color:#D4AF37;">VGH Jewellers</strong>. We have received your consultation request and our team will get back to you within <strong style="color:#fff;">24 hours</strong>.</p>
      <div class="summary-box">
        <div class="row"><span class="key">Inquiry Type</span><span class="val">${enquiry.inquiryType}</span></div>
        <div class="row"><span class="key">Phone</span><span class="val">${enquiry.phone}</span></div>
        <div class="row"><span class="key">Reference ID</span><span class="val">#ENQ-${enquiry._id.toString().slice(-6).toUpperCase()}</span></div>
      </div>
      <p>While you wait, feel free to browse our latest collections at <a href="http://localhost:4200" style="color:#D4AF37;">VGH Jewellers</a>.</p>
      <hr class="divider">
      <div class="contact-info">
        📞 <a href="tel:+917904394546">+91 79043 94546</a> &nbsp;|&nbsp;
        ✉️ <a href="mailto:vghjewellers@gmail.com">vghjewellers@gmail.com</a><br>
        <span style="font-size:12px; margin-top:6px; display:block;">Mon – Sun · 10 am – 9 pm</span>
      </div>
    </div>
    <div class="footer">VGH Jewellers · Ammasimadam Street, Meenakshipuram, Nagercoil-629001, Tamil Nadu</div>
  </div>
</body>
</html>
`;

// ─── @desc    Submit a new enquiry ──────────────────────────────────────────
// ─── @route   POST /api/enquiry
// ─── @access  Public
exports.submitEnquiry = async (req, res, next) => {
  try {
    const { fullName, email, phone, inquiryType, message } = req.body;

    // Basic validation
    if (!fullName || !email || !phone || !inquiryType || !message) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required.'
      });
    }

    // Save to DB
    const enquiry = await Enquiry.create({ fullName, email, phone, inquiryType, message });

    // Send emails (fire-and-forget — don't block response on mail delivery)
    const transporter = createTransporter();

    // 1. Notify admin
    transporter.sendMail({
      from: `"VGH Jewellers Website" <${process.env.SMTP_USER}>`,
      to: process.env.ADMIN_EMAIL || 'vghjewellers@gmail.com',
      subject: `[New Enquiry] ${inquiryType} – ${fullName}`,
      html: buildAdminEmailHtml(enquiry)
    }).catch(err => logger.error('EnquiryController.sendAdminEmail', 'Admin notification email failed', err));

    // 2. Acknowledge customer
    transporter.sendMail({
      from: `"VGH Jewellers" <${process.env.SMTP_USER}>`,
      to: email,
      subject: 'We received your enquiry – VGH Jewellers',
      html: buildCustomerEmailHtml(enquiry)
    }).catch(err => logger.error('EnquiryController.sendCustomerAckEmail', 'Customer acknowledgement email failed', err));

    res.status(201).json({
      success: true,
      message: 'Enquiry submitted successfully. We will contact you shortly.',
      data: { id: enquiry._id, referenceId: `ENQ-${enquiry._id.toString().slice(-6).toUpperCase()}` }
    });

  } catch (error) {
    logger.error('EnquiryController.submitEnquiry', 'Failed to submit enquiry', error);
    next(error);
  }
};

// ─── @desc    Get all enquiries (admin) ─────────────────────────────────────
// ─── @route   GET /api/enquiry
// ─── @access  Private/Admin
exports.getEnquiries = async (req, res, next) => {
  try {
    const enquiries = await Enquiry.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: enquiries.length, data: enquiries });
  } catch (error) {
    logger.error('EnquiryController.getEnquiries', 'Failed to fetch enquiries', error);
    next(error);
  }
};

// ─── @desc    Reply to an enquiry (sends email + marks replied) ──────────────
// ─── @route   POST /api/enquiry/:id/reply
// ─── @access  Private/Admin
exports.replyEnquiry = async (req, res, next) => {
  try {
    const { replyMessage } = req.body;
    if (!replyMessage) {
      return res.status(400).json({ success: false, message: 'Reply message is required.' });
    }

    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) {
      return res.status(404).json({ success: false, message: 'Enquiry not found.' });
    }

    // Build reply email
    const replyHtml = `
    <!DOCTYPE html>
    <html><head><meta charset="utf-8"><style>
      body { font-family: 'Segoe UI', Arial, sans-serif; background:#0d0d0d; color:#e5e5e5; margin:0; padding:0; }
      .wrapper { max-width:600px; margin:0 auto; background:#1a1a1a; border-radius:12px; overflow:hidden; border:1px solid rgba(212,175,55,0.3); }
      .header { background:linear-gradient(135deg,#1a1a1a,#2a2418); padding:32px 40px; border-bottom:1px solid rgba(212,175,55,0.2); text-align:center; }
      .header h1 { margin:0; color:#D4AF37; font-size:24px; font-weight:700; letter-spacing:3px; }
      .body { padding:36px 40px; }
      .greeting { font-size:17px; color:#fff; margin-bottom:16px; }
      p { color:#bbb; line-height:1.8; margin:0 0 16px; font-size:15px; }
      .reply-box { background:rgba(212,175,55,0.07); border-left:3px solid #D4AF37; border-radius:0 8px 8px 0; padding:20px 24px; margin:20px 0; color:#ddd; line-height:1.8; white-space:pre-wrap; }
      .footer { padding:20px 40px; border-top:1px solid rgba(255,255,255,0.07); text-align:center; color:#555; font-size:12px; }
    </style></head>
    <body>
      <div class="wrapper">
        <div class="header"><h1>VGH JEWELLERS</h1></div>
        <div class="body">
          <p class="greeting">Dear ${enquiry.fullName},</p>
          <p>Thank you for your patience. Our team has reviewed your enquiry regarding <strong style="color:#D4AF37;">${enquiry.inquiryType}</strong> and here is our response:</p>
          <div class="reply-box">${replyMessage.replace(/\n/g, '<br>')}</div>
          <p>If you have further questions, feel free to reply to this email or call us at <a href="tel:+917904394546" style="color:#D4AF37;">+91 79043 94546</a>.</p>
          <p style="color:#777;">Reference: #ENQ-${enquiry._id.toString().slice(-6).toUpperCase()}</p>
        </div>
        <div class="footer">VGH Jewellers · Ammasimadam Street, Meenakshipuram, Nagercoil-629001</div>
      </div>
    </body></html>`;

    const transporter = createTransporter();
    await transporter.sendMail({
      from: `"VGH Jewellers" <${process.env.SMTP_USER}>`,
      to: enquiry.email,
      subject: `Re: Your VGH Jewellers Enquiry – ${enquiry.inquiryType}`,
      html: replyHtml
    });

    // Update record
    enquiry.status = 'replied';
    enquiry.adminReply = replyMessage;
    enquiry.repliedAt = new Date();
    await enquiry.save();

    res.status(200).json({ success: true, message: 'Reply sent successfully.', data: enquiry });
  } catch (error) {
    logger.error('EnquiryController.replyEnquiry', 'Failed to reply to enquiry', error);
    next(error);
  }
};
