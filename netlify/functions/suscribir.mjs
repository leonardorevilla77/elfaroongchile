import { neon } from '@neondatabase/serverless';
import { Resend } from 'resend';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export default async (req) => {
  if (req.method !== 'POST') {
    return json({ error: 'Método no permitido' }, 405);
  }

  try {
    const body = await req.json();
    const fullname = String(body?.fullname ?? '').trim();
    const rawEmail = body?.email ?? body?.correo ?? '';
    const correo = String(rawEmail).trim().toLowerCase();
    const phone = String(body?.phone ?? '').trim() || null;
    const foundationnews = String(body?.foundationnews ?? '').trim() || null;

    if (!correo.includes('@')) {
      return json({ error: 'Ingresa un correo válido.' }, 400);
    }

    const sql = neon(process.env.DATABASE_URL);
    await sql
      INSERT INTO suscripciones (fullname, correo, phone, foundationnews)
      VALUES (${fullname || null}, ${correo}, ${phone}, ${foundationnews})
      ON CONFLICT (correo) DO UPDATE SET
        fullname = COALESCE(EXCLUDED.fullname, suscripciones.fullname),
        phone = COALESCE(EXCLUDED.phone, suscripciones.phone),
        foundationnews = COALESCE(EXCLUDED.foundationnews, suscripciones.foundationnews)
    ;

    if (process.env.RESEND_API_KEY) {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const from = process.env.RESEND_FROM || 'El Faro ONG <onboarding@resend.dev>';
      const to = [process.env.NOTIFY_EMAIL || 'correo-de-la-ong@gmail.com'];

      await resend.emails.send({
        from,
        to,
        replyTo: correo,
        subject: Nueva suscripción: ${fullname || correo},
        html: <p><strong>Nombre:</strong> ${fullname || 'No indicado'}</p><p><strong>Correo:</strong> ${correo}</p><p><strong>Teléfono:</strong> ${phone || 'No indicado'}</p><p><strong>Interés:</strong> ${foundationnews || 'No indicado'}</p>,
      });
    }

    return json({ ok: true, mensaje: '¡Suscripción guardada!' }, 200);
  } catch (err) {
    console.error('Error en suscribir:', err);
    return json({ error: 'Error al guardar la suscripción.' }, 500);
  }
};
