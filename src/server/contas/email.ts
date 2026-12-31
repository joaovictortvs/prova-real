import nodemailer from "nodemailer";

const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function enviarRecuperacao(d: { token: string; nome: string; email: string }) {
  const link = `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/redefinir?token=${d.token}`;
  if (!process.env.SMTP_URL) {
    if (process.env.NODE_ENV === "production") console.error("Recuperação de acesso pedida, mas SMTP_URL não está configurada: nenhum e-mail foi enviado.");
    else console.log(`\n[e-mail não configurado] Link de recuperação para ${d.email}:\n${link}\n`);
    return;
  }
  await nodemailer.createTransport(process.env.SMTP_URL).sendMail({
    from: process.env.EMAIL_REMETENTE, to: d.email, subject: "Crie uma nova senha no Prova Real",
    text: `Olá, ${d.nome}.\n\nPara criar uma nova senha, abra o link abaixo. Ele vale por 1 hora e só pode ser usado uma vez.\n\n${link}\n\nSe não foi você que pediu, ignore este e-mail: sua senha continua a mesma.`,
    html: `<p>Olá, ${escapar(d.nome)}.</p><p>Para criar uma nova senha, abra o link abaixo. Ele vale por 1 hora e só pode ser usado uma vez.</p><p><a href="${link}">Criar nova senha</a></p><p>Se não foi você que pediu, ignore este e-mail: sua senha continua a mesma.</p>`,
  });
}
