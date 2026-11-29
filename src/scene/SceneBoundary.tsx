import { Component, type ReactNode } from "react";
import { useSceneStatus } from "@/game/scene-status";

/** Drops the 3D view instead of the whole page when it fails (no WebGL, a scene that won't load), so the overlay can say so. */
export class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
    useSceneStatus.setState({ status: "failed" });
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
