import { Component, type ReactNode } from "react";

/** Shows something else when a part of the page breaks, or could not be loaded. */
export class Catch extends Component<{ instead: ReactNode; children: ReactNode }> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override render() {
    return this.state.broken ? this.props.instead : this.props.children;
  }
}
