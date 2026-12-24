import { AboutSenscope } from "./AboutSenscope";
import { HandbookLink } from "../handbook/HandbookLink";
import { DatasetShell, type DatasetShellProps } from "../App";

/** The workbench is for stand-alone modifier studies. Controller profiles live in the IDE. */
export function AppShell(props: Omit<DatasetShellProps, "active">) {
  return (
    <div className="application-shell">
      <nav className="workspace-navigation" aria-label="Product workspaces">
        <strong className="workspace-brand">Senscope</strong>
        <span>Modifier Designer</span>
        <a href="./" target="_blank" rel="noopener">My Profiles</a>
        <HandbookLink start="12-workbench" />
        <AboutSenscope />
      </nav>
      <div id="designer-workspace" data-workspace="designer" className="workspace-pane">
        <DatasetShell {...props} active />
      </div>
    </div>
  );
}
