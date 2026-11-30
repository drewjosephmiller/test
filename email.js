import nodemailer from "nodemailer";

export async function sendRegistrationEmail(email, role) {
    const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: process.env.REGISTRATION_NOTIFY_EMAIL,
            pass: process.env.GOOGLE_APP_PASSWORD,
        },
    });

    await transporter.sendMail({
        from: process.env.REGISTRATION_NOTIFY_EMAIL,
        to: "this.is.a.test.email.for.our.class@gmail.com",
        subject: "New user registration",
        text: `A new account was registered.\n\nEmail: ${email}\nRole: ${role}\n`
    });
}