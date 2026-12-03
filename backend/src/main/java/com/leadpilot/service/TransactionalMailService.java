package com.leadpilot.service;

import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.util.Properties;

@Service
public class TransactionalMailService {
    private final String smtpHost;
    private final int smtpPort;
    private final String smtpUser;
    private final String smtpPass;
    private final String smtpFrom;
    private final boolean smtpEnabled;

    @Autowired
    public TransactionalMailService(
        @Value("${leadpilot.providers.smtp-enabled:false}") boolean smtpEnabled,
        @Value("${leadpilot.providers.smtp-host:}") String smtpHost,
        @Value("${leadpilot.providers.smtp-port:587}") int smtpPort,
        @Value("${leadpilot.providers.smtp-user:}") String smtpUser,
        @Value("${leadpilot.providers.smtp-pass:}") String smtpPass,
        @Value("${leadpilot.providers.smtp-from:}") String smtpFrom
    ) {
        this.smtpEnabled = smtpEnabled;
        this.smtpHost = smtpHost != null ? smtpHost.trim() : "";
        this.smtpPort = smtpPort;
        this.smtpUser = smtpUser != null ? smtpUser.trim() : "";
        this.smtpPass = smtpPass != null ? smtpPass.trim() : "";
        this.smtpFrom = smtpFrom != null ? smtpFrom.trim() : "";
    }

    public boolean isConfigured() {
        return !smtpHost.isBlank() && !smtpUser.isBlank() && !smtpPass.isBlank()
            && (smtpEnabled || !smtpFrom.isBlank() || smtpUser.contains("@"));
    }

    public String missingConfigurationMessage() {
        return "Transactional email delivery is not configured on this server (missing SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM).";
    }

    public void sendPasswordResetEmail(String toEmail, String fullName, String resetUrl) {
        if (!isConfigured()) {
            throw new IllegalStateException(missingConfigurationMessage());
        }
        String fromAddr = !smtpFrom.isBlank() ? smtpFrom : smtpUser;
        if (!fromAddr.contains("@")) {
            throw new IllegalStateException("Invalid SMTP_FROM sender address configured.");
        }
        try {
            JavaMailSenderImpl sender = createMailSender();
            MimeMessage msg = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(msg, true, StandardCharsets.UTF_8.name());
            helper.setFrom(fromAddr);
            helper.setTo(toEmail);
            helper.setSubject("LeadPilot Password Reset Instructions");

            String safeName = (fullName != null && !fullName.isBlank()) ? fullName.trim() : "there";
            String plainText = "Hi " + safeName + ",\n\n"
                + "We received a request to reset your LeadPilot password.\n"
                + "Open the link below within 20 minutes to choose a new password:\n\n"
                + resetUrl + "\n\n"
                + "If you did not request this change, you can safely ignore this email.\n";
            String html = "<p>Hi " + escapeHtml(safeName) + ",</p>"
                + "<p>We received a request to reset your LeadPilot password.</p>"
                + "<p><a href=\"" + escapeHtml(resetUrl) + "\">Reset your LeadPilot password</a></p>"
                + "<p>This single-use link expires in 20 minutes. If you did not request this change, you can ignore this email.</p>";
            helper.setText(plainText, html);
            sender.send(msg);
        } catch (Exception ex) {
            throw new IllegalStateException("SMTP password reset delivery failed: " + ex.getMessage(), ex);
        }
    }

    protected JavaMailSenderImpl createMailSender() {
        JavaMailSenderImpl sender = new JavaMailSenderImpl();
        sender.setHost(smtpHost);
        sender.setPort(smtpPort);
        sender.setUsername(smtpUser);
        sender.setPassword(smtpPass);
        Properties props = sender.getJavaMailProperties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.auth", "true");
        if (smtpPort == 465) {
            props.put("mail.smtp.ssl.enable", "true");
        } else {
            props.put("mail.smtp.starttls.enable", "true");
        }
        props.put("mail.smtp.connectiontimeout", "5000");
        props.put("mail.smtp.timeout", "8000");
        return sender;
    }

    private String escapeHtml(String s) {
        return s.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;");
    }
}
