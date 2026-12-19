import { Dashboard } from "./Dashboard";
import { demoWorkspace } from "@/lib/demo-data";

export default function App() {
  return <Dashboard initialData={demoWorkspace} demo={true} userName="Sophie" publicDemo />;
}