import type { Widget } from "@/lib/dashboard-types";
import type { SaveStatus } from "@/lib/use-dashboard";
import { TickerWidget } from "./widgets/TickerWidget";
import { ClockWidget } from "./widgets/ClockWidget";
import { WeatherWidget } from "./widgets/WeatherWidget";
import { NotesWidget } from "./widgets/NotesWidget";
import { FeedWidget } from "./widgets/FeedWidget";
import { EmbedWidget } from "./widgets/EmbedWidget";

interface Props {
  widget: Widget;
  onChange: (patch: Partial<Widget>) => void;
  tempUnit?: "celsius" | "fahrenheit";
  saveStatus?: SaveStatus;
}

export function WidgetRenderer({ widget, onChange, tempUnit, saveStatus }: Props) {
  switch (widget.type) {
    case "stock":
    case "crypto":
      return <TickerWidget widget={widget} />;
    case "clock":
      return <ClockWidget widget={widget} />;
    case "weather":
      return <WeatherWidget widget={widget} unit={tempUnit ?? "celsius"} />;
    case "notes":
      return <NotesWidget widget={widget} onChange={onChange} saveStatus={saveStatus ?? "idle"} />;
    case "rss":
      return <FeedWidget widget={widget} />;
    case "embed":
      return <EmbedWidget widget={widget} />;
    default:
      return null;
  }
}
