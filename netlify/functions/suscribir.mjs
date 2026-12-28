import { neon } from '@neondatabase/serverless';
import { Resend } from 'resend';

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

export default async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Método no permitido' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();
    const fullname = (body.fullname || '').trim();
    const correo = (body.email  body.correo  '').trim().toLowerCase();
    const phone = (body.phone  '').trim()  null;
    const foundationnews = (body.foundationnews  '').trim()  null;

    if (!correo || !correo.includes('@')) {
      return new Response(JSON.stringify({ error: 'Ingresa un correo válido.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 1. Guardar en Neon
    const sql = neon(process.env.DATABASE_URL);
    await sql
      INSERT INTO suscripciones (fullname, correo, phone, foundationnews)
      VALUES (${fullname || null}, ${correo}, ${phone}, ${foundationnews})
      ON CONFLICT (correo) DO UPDATE SET
        fullname = COALESCE(EXCLUDED.fullname, suscripciones.fullname),
        phone = COALESCE(EXCLUDED.phone, suscripciones.phone),
        foundationnews = COALESCE(EXCLUDED.foundationnews, suscripciones.foundationnews)
    ;

    // 2. Enviar notificación por Resend (solo si la API Key está configurada)
    if (resend) {
      const from = process.env.RESEND_FROM || 'El Faro ONG <onboarding@resend.dev>';
      const to = process.env.NOTIFY_EMAIL
        ? [process.env.NOTIFY_EMAIL]
        : ['correo-de-la-ong@gmail.com'];

      await resend.emails.send({
        from,
        to,
        replyTo: correo,
        subject: Nueva suscripción: ${fullname || correo},
        html: 
          <h2>Nueva suscripción en El Faro ONG</h2>
          <p><strong>Nombre:</strong> ${fullname || 'No indicado'}</p>
          <p><strong>Correo:</strong> ${correo}</p>
          <p><strong>Teléfono:</strong> ${phone || 'No indicado'}</p>
          <p><strong>Noticias / Interés:</strong> ${foundationnews || 'No indicado'}</p>
        ,
      });
    }

    return new Response(JSON.stringify({ ok: true, mensaje: '¡Suscripción guardada!' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Error en suscribir:', err);
    return new Response(JSON.stringify({ error: 'Error al guardar la suscripción.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};