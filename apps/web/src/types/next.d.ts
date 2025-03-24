import 'next';

declare module 'next' {
  interface LayoutProps {
    children: any;
    params?: any;
  }
}