import { OpenStatus } from "@/components/open-status";
import {
  formatOpeningDay,
  formatPeriods,
  formatSpecialDate,
  getOpenStatus,
  getUpcomingSpecialHours,
} from "@/lib/hours";
import type { Location } from "@/lib/types";

export function HoursTable({ location }: { location: Location }) {
  const upcoming = getUpcomingSpecialHours(location);

  return (
    <div className="hours-layout">
      <div className="hours-status">
        <OpenStatus
          hours={location.hours}
          initialStatus={getOpenStatus(location)}
          variant="panel"
        />
        <p className="hours-note">{location.hours.note}</p>
        <p className="hours-note hours-note--muted">
          All hours are shown in {location.address.city} local time
          {location.hours.timezone ? ` (${location.hours.timezone.replaceAll("_", " ")})` : ""}.
        </p>

        {location.hours.temporaryClosure && (
          <div className="notice notice--warning">
            <strong>Temporary closure</strong>
            <p>
              {formatSpecialDate(location.hours.temporaryClosure.start)} –{" "}
              {formatSpecialDate(location.hours.temporaryClosure.end)}:{" "}
              {location.hours.temporaryClosure.reason}
            </p>
          </div>
        )}
      </div>

      <div className="hours-table-wrap">
        <table className="hours-table">
          <caption className="sr-only">
            Opening hours for {location.name} in {location.address.neighbourhood},{" "}
            {location.address.city}
          </caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Hours</th>
            </tr>
          </thead>
          <tbody>
            {location.hours.days.map((day) => (
              <tr key={day.day} className={day.closed ? "is-closed" : undefined}>
                <th scope="row">{day.day}</th>
                <td>{formatOpeningDay(day)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {upcoming.length > 0 && (
        <div className="special-hours">
          <h3 className="special-hours__title">Upcoming special hours</h3>
          <ul className="special-hours__list">
            {upcoming.map((entry) => (
              <li key={entry.date}>
                <span className="special-hours__date">
                  {formatSpecialDate(entry.date)}
                </span>
                <span className="special-hours__hours">
                  {entry.closed ? "Closed" : formatPeriods(entry.periods)}
                </span>
                <span className="special-hours__note">{entry.note}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
