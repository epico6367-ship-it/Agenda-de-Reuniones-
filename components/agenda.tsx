"use client";

import { FormEvent, useEffect, useState } from "react";

type Meeting = {
  id: string;
  guestName: string;
  guestEmail: string;
  description: string | null;
  startsAt: string;
};

type BookedMeeting = {
  id: string;
  slot: string;
  guestName: string;
  description: string | null;
  canCancel: boolean;
};

const TIMES = ["14:00", "14:30", "15:00", "15:30", "16:00", "16:30"];

function getDateParts(date: Date, timeZone: string) {
  const values = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date).map(({ type, value }) => [type, value]));
  return { year: Number(values.year), month: Number(values.month), day: Number(values.day) };
}

function prettyTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

function timeUntilMeeting(startsAt: number, now: number | null) {
  if (now === null) return "Calculando";
  const minutes = Math.max(0, Math.ceil((startsAt - now) / 60_000));
  if (minutes === 0) return "Ahora";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes === 0 ? `${hours} h` : `${hours} h ${remainingMinutes} min`;
}

function getDays(now = new Date(), timeZone = "UTC") {
  const today = getDateParts(now, timeZone);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.UTC(today.year, today.month - 1, today.day + index));
    return {
      date: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`,
      weekday: new Intl.DateTimeFormat("es", { timeZone: "UTC", weekday: "short" }).format(date),
      day: new Intl.DateTimeFormat("es", { timeZone: "UTC", day: "2-digit" }).format(date),
      month: new Intl.DateTimeFormat("es", { timeZone: "UTC", month: "short" }).format(date),
      full: new Intl.DateTimeFormat("es", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" }).format(date),
    };
  });
}

export default function Agenda() {
  const [days, setDays] = useState(() => getDays());
  const [selectedDate, setSelectedDate] = useState(days[0].date);
  const [selectedTime, setSelectedTime] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [bookings, setBookings] = useState<BookedMeeting[]>([]);
  const [selectedMeeting, setSelectedMeeting] = useState<BookedMeeting | null>(null);
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [loginUsername, setLoginUsername] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [cancelConfirmation, setCancelConfirmation] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [currentTime, setCurrentTime] = useState<number | null>(null);

  useEffect(() => {
    const updateTime = () => setCurrentTime(Date.now());
    updateTime();
    const timer = window.setInterval(updateTime, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  async function refresh(from = days[0].date, timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC") {
    try {
      const response = await fetch(`/api/availability?from=${from}&timezone=${encodeURIComponent(timeZone)}`);
      if (!response.ok) throw new Error("Meeting availability is temporarily unavailable.");
      const data = await response.json();
      setBookings(data.bookings);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load availability.");
    } finally {
      setLoading(false);
    }
  }

  async function refreshDashboard() {
    const response = await fetch("/api/dashboard");
    if (response.status === 401) {
      setIsLoggedIn(false);
      setMeeting(null);
      return;
    }
    if (!response.ok) {
      const data = await response.json();
      setIsLoggedIn(false);
      setMeeting(null);
      setError(data.error ?? "The team agenda is temporarily unavailable.");
      return;
    }
    const data = await response.json();
    setIsLoggedIn(true);
    setMeeting(data.meeting ?? null);
  }

  useEffect(() => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const localDays = getDays(new Date(), timeZone);
    setDays(localDays);
    setSelectedDate(localDays[0].date);
    void refresh(localDays[0].date, timeZone);
    void refreshDashboard();
    // The first render uses UTC for server/client parity; switch to the viewer's calendar after hydration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isLoggedIn || !meeting) return;
    const startsAt = new Date(meeting.startsAt).getTime();
    if (startsAt <= Date.now()) return;
    const remind = () => {
      if (startsAt <= Date.now()) return;
      const minutesLeft = Math.ceil((startsAt - Date.now()) / 60_000);
      setNotice(
        minutesLeft > 0
          ? `Tu próxima reunión con ${meeting.guestName} comienza en ${minutesLeft} minutos.`
          : `Tu próxima reunión con ${meeting.guestName} está por comenzar.`,
      );
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("Tu próxima reunión", {
          body: `${meeting.guestName} · ${new Intl.DateTimeFormat("es", { hour: "numeric", minute: "2-digit" }).format(startsAt)}`,
        });
      }
    };
    const delay = startsAt - Date.now() - 10 * 60 * 1000;
    if (delay <= 0) {
      remind();
      return;
    }
    const timer = window.setTimeout(remind, delay);
    return () => window.clearTimeout(timer);
  }, [isLoggedIn, meeting?.id, meeting?.startsAt]);

  const currentDay = days.find((day) => day.date === selectedDate)!;
  const meetingStartsAt = meeting ? new Date(meeting.startsAt).getTime() : null;
  const minutesUntilMeeting = meetingStartsAt !== null && currentTime !== null
    ? Math.max(0, Math.ceil((meetingStartsAt - currentTime) / 60_000))
    : null;
  const availableCount = TIMES.filter((time) => {
    const startsAt = new Date(`${selectedDate}T${time}:00`);
    return !bookings.some(({ slot }) => slot === `${selectedDate}T${time}`) && startsAt.getTime() > Date.now();
  }).length;

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          description: formData.get("description"),
          date: selectedDate,
          time: selectedTime,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Booking could not be completed.");
      setNotice("Tu reunión quedó agendada. ¡Nos vemos pronto!");
      setSelectedTime("");
      setDetailsOpen(false);
      form.reset();
      await refresh();
      await refreshDashboard();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Booking could not be completed.");
      await refresh();
    }
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const formData = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: formData.get("username"), password: formData.get("password") }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not sign in.");
      setLoginOpen(false);
      setNotice("Sesión iniciada. Ya puedes ver la agenda del equipo.");
      await refreshDashboard();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sign in.");
    }
  }

  async function submitRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const formData = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: formData.get("username"),
          password: formData.get("password"),
          invitationCode: formData.get("invitationCode"),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "No se pudo crear la cuenta.");
      setRegistrationOpen(false);
      setLoginUsername(data.username);
      setLoginOpen(true);
      setNotice("Cuenta creada. Inicia sesión para continuar.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo crear la cuenta.");
    }
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    setIsLoggedIn(false);
    setMeeting(null);
    setMenuOpen(false);
    setNotice("Has cerrado sesión.");
  }

  async function cancelSelectedMeeting() {
    if (!selectedMeeting || !selectedMeeting.canCancel) return;
    setCancelling(true);
    setError("");
    try {
      const response = await fetch(`/api/bookings/${encodeURIComponent(selectedMeeting.id)}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "No se pudo cancelar la reunión.");
      setSelectedMeeting(null);
      setCancelConfirmation(false);
      setNotice("La reunión se canceló correctamente.");
      await refresh();
      await refreshDashboard();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo cancelar la reunión.");
    } finally {
      setCancelling(false);
    }
  }

  function enableReminder() {
    if ("Notification" in window) {
      void Notification.requestPermission().then((permission) => {
        setNotice(permission === "granted" ? "Avisos activados en este navegador." : "No se activaron los avisos del navegador.");
      });
    }
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <div className="brand-space" aria-hidden="true" />
        <div className="topbar-right">
          <div className="brand-lockup" aria-label="Agenda">
            <span className="brand-title">Agenda</span>
          </div>
          <div className="menu-wrap">
            <button
              className="menu-button"
              type="button"
              aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={menuOpen}
              aria-controls="team-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span /><span /><span />
            </button>
            {menuOpen && (
              <div className="team-menu" id="team-menu">
                {isLoggedIn ? (
                  <button className="menu-item" type="button" onClick={logout}>Cerrar sesión</button>
                ) : (
                  <button className="menu-item" type="button" onClick={() => { setError(""); setLoginOpen(true); setMenuOpen(false); }}>Acceso del equipo</button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <section className="hero">
        {isLoggedIn && (
          <section className="upcoming-card" aria-label="Próxima reunión">
            {meeting ? (
              <>
                <div className="upcoming-main">
                  <div className="upcoming-label"><span className="live-dot" /> PRÓXIMA REUNIÓN</div>
                  <strong className="upcoming-name">{meeting.guestName}</strong>
                </div>
                <div className="upcoming-schedule">
                  <span>FECHA Y HORA</span>
                  <strong className="upcoming-date">{new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(meeting.startsAt))}</strong>
                </div>
                <div className={`upcoming-countdown ${minutesUntilMeeting !== null && minutesUntilMeeting <= 10 ? "urgent" : ""}`}>
                  <span>COMIENZA EN</span>
                  <strong>{meetingStartsAt === null ? "Calculando" : timeUntilMeeting(meetingStartsAt, currentTime)}</strong>
                </div>
                <button className="reminder-link" onClick={enableReminder}>Aviso 10 min antes ↗</button>
              </>
            ) : (
              <>
                <div className="upcoming-main">
                  <div className="upcoming-label"><span className="live-dot" /> PRÓXIMA REUNIÓN</div>
                  <p className="empty-meeting">No hay reuniones próximas.</p>
                </div>
              </>
            )}
          </section>
        )}
      </section>

      <section className="booking-layout" aria-label="Reserva una reunión">
        <div className="scheduler scheduler-card">
          <div className="scheduler-meta">
            <span>◷ &nbsp; Reuniones de 30 minutos</span>
            <span>◉ &nbsp; Horarios en tu zona local</span>
          </div>
          <div className="schedule-heading">
            <div><h3>Elige un día</h3></div>
            <div className="week-range">{days[0].month} {days[0].day} — {days[6].month} {days[6].day}</div>
          </div>
          <div className="date-list" role="group" aria-label="Elige una fecha">
            {days.map((day, index) => (
              <button
                key={day.date}
                className={`date-option ${selectedDate === day.date ? "selected" : ""}`}
                onClick={() => { setSelectedDate(day.date); setSelectedTime(""); setSelectedMeeting(null); setDetailsOpen(true); }}
                aria-pressed={selectedDate === day.date}
              >
                <span>{index === 0 ? "HOY" : day.weekday.toUpperCase()}</span>
                <strong>{day.day}</strong>
                <small>{day.month}</small>
              </button>
            ))}
          </div>
          <div className="time-heading"><div><h3>Elige una hora</h3><span>{currentDay.full}</span></div><span className="slots-left">{availableCount} DISPONIBLES</span></div>
          <div className="time-grid">
            {TIMES.map((time) => {
              const bookedMeeting = bookings.find(({ slot }) => slot === `${selectedDate}T${time}`);
              const isBooked = Boolean(bookedMeeting);
              const isPast = new Date(`${selectedDate}T${time}:00`).getTime() <= Date.now();
              return (
                <button
                  key={time}
                  className={`time-option ${isBooked ? "booked" : ""} ${selectedTime === time ? "selected" : ""}`}
                  disabled={!isBooked && (isPast || loading)}
                  onClick={() => {
                    if (bookedMeeting) {
                      setSelectedMeeting(bookedMeeting);
                    } else if (selectedTime === time && detailsOpen) {
                      setSelectedTime("");
                      setDetailsOpen(false);
                    } else {
                      setSelectedTime(time);
                      setDetailsOpen(true);
                    }
                  }}
                  aria-label={bookedMeeting ? `${prettyTime(time)}, reservado. Ver detalles de ${bookedMeeting.guestName}` : prettyTime(time)}
                  aria-pressed={selectedTime === time}
                >
                  {prettyTime(time)}{isBooked && <span>RESERVADO</span>}{!isBooked && isPast && <span>PASADO</span>}
                </button>
              );
            })}
          </div>
          {detailsOpen && (
            <div className="booking-form-wrap">
              <div className="form-heading">
                <div><h3>{selectedTime && isLoggedIn ? "Agendar reunión" : "Acceso de administrador"}</h3><span>{selectedTime ? `${currentDay.weekday}, ${currentDay.day} ${currentDay.month} · ${prettyTime(selectedTime)}` : "Elige un horario disponible para continuar."}</span></div>
                <button className="collapse-form-button" type="button" aria-label="Ocultar formulario" title="Ocultar formulario" onClick={() => setDetailsOpen(false)}>⌃</button>
              </div>
              {!selectedTime ? (
                <p className="booking-access-note">Selecciona una hora disponible para agendar.</p>
              ) : !isLoggedIn ? (
                <div className="booking-access-prompt">
                  <p>Solo los administradores pueden agendar reuniones.</p>
                  <button className="submit-button" type="button" onClick={() => { setError(""); setLoginOpen(true); }}>Iniciar sesión para agendar <span>↗</span></button>
                </div>
              ) : (
                <form onSubmit={submitBooking} className="booking-form">
                  <label>NOMBRE COMPLETO<input name="name" autoComplete="name" placeholder="¿Cómo te llamas?" required maxLength={100} /></label>
                  <label>CORREO ELECTRÓNICO<input name="email" type="email" autoComplete="email" placeholder="tu@empresa.com" required maxLength={254} /></label>
                  <label>¿ALGO QUE DEBAMOS SABER? <span className="optional">OPCIONAL</span><textarea name="description" placeholder="Cuéntanos un poco sobre el tema de la reunión." rows={3} maxLength={1000} /></label>
                  <button className="submit-button" type="submit" disabled={loading}>Confirmar reunión <span>↗</span></button>
                  <div className="privacy-note"><span>◈</span> Usamos tus datos únicamente para preparar esta reunión.</div>
                </form>
              )}
            </div>
          )}
        </div>
      </section>
      <footer className="footer"><div>© {new Date().getFullYear()} AGENDA <span>·</span> ORGANIZA TUS REUNIONES</div><div>HAZ QUE HOY CUENTE <b>✳</b></div></footer>

      {(notice || error) && <div className={`toast ${error ? "error" : ""}`} role="status">{error || notice}<button onClick={() => { setError(""); setNotice(""); }} aria-label="Dismiss notification">×</button></div>}

      {selectedMeeting && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setSelectedMeeting(null); setCancelConfirmation(false); } }}>
          <div className="meeting-details-modal" role="dialog" aria-modal="true" aria-labelledby="meeting-details-title">
            <button className="modal-close" onClick={() => { setSelectedMeeting(null); setCancelConfirmation(false); }} aria-label="Cerrar detalles">×</button>
            <div className="eyebrow">REUNIÓN AGENDADA</div>
            <h2 id="meeting-details-title">{selectedMeeting.guestName}</h2>
            <p className="meeting-detail-time">{new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(`${selectedMeeting.slot}:00`))}</p>
            <div className="meeting-detail-description">
              <span>DESCRIPCIÓN</span>
              <p>{selectedMeeting.description || "No se añadió una descripción."}</p>
            </div>
            <p className="meeting-detail-privacy">El correo electrónico no se muestra públicamente.</p>
            {selectedMeeting.canCancel && !cancelConfirmation && (
              <button className="cancel-meeting-button" type="button" onClick={() => setCancelConfirmation(true)}>Cancelar reunión</button>
            )}
            {selectedMeeting.canCancel && cancelConfirmation && (
              <div className="cancel-confirmation" role="alert">
                <p>¿Confirmas que quieres cancelar esta reunión?</p>
                <button className="cancel-back-button" type="button" disabled={cancelling} onClick={() => setCancelConfirmation(false)}>Volver</button>
                <button className="cancel-meeting-button" type="button" disabled={cancelling} onClick={() => void cancelSelectedMeeting()}>{cancelling ? "Cancelando…" : "Sí, cancelar"}</button>
              </div>
            )}
          </div>
        </div>
      )}

      {loginOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setLoginOpen(false); }}>
        <div className="login-modal" role="dialog" aria-modal="true" aria-labelledby="login-title">
          <button className="modal-close" onClick={() => setLoginOpen(false)} aria-label="Close">×</button>
          <div className="eyebrow">ACCESO DE ADMINISTRADOR</div><h2 id="login-title">Iniciar sesión</h2><p>Accede para administrar tus reuniones.</p>
          <form onSubmit={submitLogin} className="booking-form">
            <label>USUARIO<input name="username" autoComplete="username" required maxLength={40} value={loginUsername} onChange={(event) => setLoginUsername(event.target.value)} /></label>
            <label>CONTRASEÑA<input name="password" type="password" autoComplete="current-password" required /></label>
            <button className="submit-button" type="submit">Iniciar sesión <span>↗</span></button>
          </form>
          <button className="auth-switch" type="button" onClick={() => { setLoginOpen(false); setRegistrationOpen(true); }}>Crear cuenta de administrador</button>
        </div>
      </div>}

      {registrationOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setRegistrationOpen(false); }}>
        <div className="login-modal" role="dialog" aria-modal="true" aria-labelledby="registration-title">
          <button className="modal-close" onClick={() => setRegistrationOpen(false)} aria-label="Cerrar">×</button>
          <div className="eyebrow">REGISTRO DE ADMINISTRADOR</div><h2 id="registration-title">Crear cuenta</h2><p>El registro requiere un código de invitación.</p>
          <form onSubmit={submitRegistration} className="booking-form">
            <label>USUARIO<input name="username" autoComplete="username" required minLength={3} maxLength={40} /></label>
            <label>CONTRASEÑA<input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={256} /></label>
            <label>CÓDIGO DE INVITACIÓN<input name="invitationCode" type="password" autoComplete="off" required /></label>
            <button className="submit-button" type="submit">Crear cuenta <span>↗</span></button>
          </form>
          <button className="auth-switch" type="button" onClick={() => { setRegistrationOpen(false); setLoginOpen(true); }}>Volver a iniciar sesión</button>
        </div>
      </div>}
    </main>
  );
}
