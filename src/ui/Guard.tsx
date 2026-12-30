import { Component, type ReactNode } from 'react';

/** Keeps the header usable when a page breaks, and offers a way out. */
export class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="page">
        <h1>Trang này bị lỗi</h1>
        <p className="lead">Tiến độ của bạn vẫn còn nguyên. Thử tải lại, hoặc về trang chủ.</p>
        <div className="lab-buttons">
          <button type="button" className="button button-main" onClick={() => window.location.reload()}>
            Tải lại
          </button>
          <a className="button" href="#/">
            Về trang chủ
          </a>
        </div>
      </div>
    );
  }
}
