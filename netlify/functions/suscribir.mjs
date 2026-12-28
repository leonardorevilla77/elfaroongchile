import { neon } from '@neondatabase/serverless';
import { Resend } from 'resend';

const BT = String.fromCharCode(96);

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
    const fullname = String(body.fullname ? body.fullname : '').trim();
    const rawEmail = body.email ? body.email : body.correo ? body.correo : '';
    const correo = String(rawEmail).trim().toLowerCase();
    const phone = String(body.phone ? body.phone : '').trim();
    const foundationnews = String(body.foundationnews ? body.foundationnews : '').trim();

    if (!correo || correo.indexOf('@') === -1) {
      return json({ error: 'Ingresa un correo válido.' }, 400);
    }

    const sql = neon(process.env.DATABASE_URL);
    const sqlText =
      'INSERT INTO suscripciones (fullname, correo, phone, foundationnews) ' +
      'VALUES (' +
      (fullname ? "'" + fullname.replace(/'/g, "''") + "'" : 'NULL') + ', ' +
      "'" + correo.replace(/'/g, "''") + "', " +
      (phone ? "'" + phone.replace(/'/g, "''") + "'" : 'NULL') + ', ' +
      (foundationnews ? "'" + foundationnews.replace(/'/g, "''") + "'" : 'NULL') +
      ') ' +
      'ON CONFLICT (correo) DO UPDATE SET ' +
      'fullname = COALESCE(EXCLUDED.fullname, suscripciones.fullname), ' +
      'phone = COALESCE(EXCLUDED.phone, suscripciones.phone), ' +
      'foundationnews = COALESCE(EXCLUDED.foundationnews, suscripciones.foundationnews)';

    const runTagged = new Function('sql', 'query', 'return sql' + BT + query + BT + ';');
    await runTagged(sql, sqlText);

    if (process.env.RESEND_API_KEY) {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const from = process.env.RESEND_FROM || 'El Faro ONG <onboarding@resend.dev>';
        const to = [process.env.NOTIFY_EMAIL || 'correo-de-la-ong@gmail.com'];
        const labelName = fullname || 'No indicado';
        const labelPhone = phone || 'No indicado';
        const labelNews = foundationnews || 'No indicado';

        await resend.emails.send({
          from: from,
          to: to,
          replyTo: correo,
          subject: 'Nueva suscripción: ' + (fullname || correo),
          html:
            '<p><strong>Nombre:</strong> ' + labelName + '</p>' +
            '<p><strong>Correo:</strong> ' + correo + '</p>' +
            '<p><strong>Teléfono:</strong> ' + labelPhone + '</p>' +
            '<p><strong>Interés:</strong> ' + labelNews + '</p>',
        });
      } catch (mailErr) {
        console.error('Error en Resend:', mailErr);
      }
    }

    return json({ ok: true, mensaje: '¡Suscripción guardada!' }, 200);
  } catch (err) {
    console.error('Error en suscribir:', err);
    return json({ error: 'Error: ' + (err && err.message ? err.message : String(err)) }, 500);
  }
};
