import React from 'react';
import {
  IonLabel,
  IonRouterOutlet,
  IonTabBar,
  IonTabButton,
  IonTabs,
} from '@ionic/react';
import { Redirect, Route } from 'react-router-dom';
import { AkunPage } from './AkunPage';
import { DashboardPage } from './DashboardPage';
import { InfoMenuPage } from './InfoMenuPage';
import { LainnyaMenuPage } from './LainnyaMenuPage';

const NavHomeIcon: React.FC = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ marginBottom: '2px' }}>
    <path
      fill="currentColor"
      opacity="0.5"
      d="M2 12.2039C2 9.91549 2 8.77128 2.5192 7.82274C3.0384 6.87421 3.98695 6.28551 5.88403 5.10813L7.88403 3.86687C9.88939 2.62229 10.8921 2 12 2C13.1079 2 14.1106 2.62229 16.116 3.86687L18.116 5.10812C20.0131 6.28551 20.9616 6.87421 21.4808 7.82274C22 8.77128 22 9.91549 22 12.2039V13.725C22 17.6258 22 19.5763 20.8284 20.7881C19.6569 22 17.7712 22 14 22H10C6.22876 22 4.34315 22 3.17157 20.7881C2 19.5763 2 17.6258 2 13.725V12.2039Z"
    />
    <path
      fill="currentColor"
      d="M11.25 18C11.25 18.4142 11.5858 18.75 12 18.75C12.4142 18.75 12.75 18.4142 12.75 18V15C12.75 14.5858 12.4142 14.25 12 14.25C11.5858 14.25 11.25 14.5858 11.25 15V18Z"
    />
  </svg>
);

const NavInfoIcon: React.FC = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ marginBottom: '2px' }}>
    <path
      fill="currentColor"
      opacity="0.5"
      d="M3.17157 7.17157C2 8.34315 2 10.2288 2 14C2 17.7712 2 19.6569 3.17157 20.8284C4.34315 22 6.22876 22 10 22H14C17.7712 22 19.6569 22 20.8284 20.8284C22 19.6569 22 17.7712 22 14C22 10.2288 22 8.34315 20.8284 7.17157C19.6569 6 17.7712 6 14 6H10C6.22876 6 4.34315 6 3.17157 7.17157Z"
    />
    <path fill="currentColor" d="M8 8C8.55228 8 9 8.44772 9 9C9 9.55229 8.55228 10 8 10C7.44772 10 7 9.55229 7 9C7 8.44772 7.44772 8 8 8Z" />
    <path fill="currentColor" d="M16 8C16.5523 8 17 8.44772 17 9C17 9.55229 16.5523 10 16 10C15.4477 10 15 9.55229 15 9C15 8.44772 15.4477 8 16 8Z" />
    <path
      fill="currentColor"
      d="M12.0518 1.25C12.9502 1.24997 13.7001 1.25011 14.2949 1.33008C14.9225 1.41451 15.489 1.60031 15.9443 2.05566C16.3997 2.51102 16.5855 3.07747 16.6699 3.70508C16.7499 4.29985 16.75 5.04978 16.75 5.94824V6.02539C16.293 6.01044 15.7947 6.00457 15.25 6.00195V6C15.25 5.03599 15.2485 4.38831 15.1836 3.90527C15.1215 3.44389 15.0141 3.24652 14.8838 3.11621C14.7535 2.98591 14.5561 2.87845 14.0947 2.81641C13.6117 2.75146 12.964 2.75 12 2.75C11.036 2.75 10.3883 2.75146 9.90527 2.81641C9.44389 2.87845 9.24652 2.98591 9.11621 3.11621C8.9859 3.24652 8.87845 3.44389 8.81641 3.90527C8.75146 4.38831 8.75 5.03599 8.75 6V6.00195C8.20535 6.00457 7.70703 6.01044 7.25 6.02539V5.94824C7.24997 5.04978 7.25011 4.29985 7.33008 3.70508C7.41451 3.07747 7.60031 2.51102 8.05566 2.05566C8.51102 1.60031 9.07747 1.41451 9.70508 1.33008C10.2999 1.25011 11.0498 1.24997 11.9482 1.25H12.0518Z"
    />
  </svg>
);

const NavLainnyaIcon: React.FC = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ marginBottom: '2px' }}>
    <path
      fill="currentColor"
      opacity="0.5"
      d="M2 6.21053C2 4.22567 2 3.23323 2.65901 2.61662C3.31802 2 4.37868 2 6.5 2C8.62132 2 9.68198 2 10.341 2.61662C11 3.23323 11 4.22567 11 6.21053V17.7895C11 19.7743 11 20.7668 10.341 21.3834C9.68198 22 8.62132 22 6.5 22C4.37868 22 3.31802 22 2.65901 21.3834C2 20.7668 2 19.7743 2 17.7895V6.21053Z"
    />
    <path
      fill="currentColor"
      d="M17.5 11C19.6213 11 20.6818 11.0002 21.3408 11.6445C21.9998 12.2889 22 13.3262 22 15.4004V17.5996C22 19.6738 21.9998 20.7111 21.3408 21.3555C20.6818 21.9998 19.6213 22 17.5 22C15.3787 22 14.3182 21.9998 13.6592 21.3555C13.0002 20.7111 13 19.6738 13 17.5996V15.4004C13 13.3262 13.0002 12.2889 13.6592 11.6445C14.3182 11.0002 15.3787 11 17.5 11Z"
    />
    <path
      fill="currentColor"
      d="M18.625 2C19.6734 2 20.1978 2.00012 20.6113 2.17773C21.1625 2.41459 21.6008 2.8688 21.8291 3.44043C22.0003 3.86921 22 4.41293 22 5.5C22 6.58707 22.0003 7.13079 21.8291 7.55957C21.6008 8.1312 21.1625 8.58541 20.6113 8.82227C20.1978 8.99988 19.6734 9 18.625 9H16.375C15.3266 9 14.8022 8.99988 14.3887 8.82227C13.8375 8.58541 13.3992 8.1312 13.1709 7.55957C12.9997 7.13079 13 6.58707 13 5.5C13 4.41293 12.9997 3.86921 13.1709 3.44043C13.3992 2.8688 13.8375 2.41459 14.3887 2.17773C14.8022 2.00012 15.3266 2 16.375 2H18.625Z"
    />
  </svg>
);

const NavAkunIcon: React.FC = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ marginBottom: '2px' }}>
    <path
      fill="currentColor"
      opacity="0.5"
      d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
    />
    <path
      fill="currentColor"
      d="M16.807 19.0112C15.4398 19.9504 13.7841 20.5 12 20.5C10.2159 20.5 8.56023 19.9503 7.193 19.0111C6.58915 18.5963 6.33109 17.8062 6.68219 17.1632C7.41001 15.8302 8.90973 15 12 15C15.0903 15 16.59 15.8303 17.3178 17.1632C17.6689 17.8062 17.4108 18.5964 16.807 19.0112Z"
    />
    <path
      fill="currentColor"
      d="M12 12C13.6569 12 15 10.6569 15 9C15 7.34315 13.6569 6 12 6C10.3432 6 9.00004 7.34315 9.00004 9C9.00004 10.6569 10.3432 12 12 12Z"
    />
  </svg>
);

export const TabsShell: React.FC = () => {
  return (
    <IonTabs>
      <IonRouterOutlet>
        <Route exact path="/tabs/beranda" component={DashboardPage} />
        <Route exact path="/tabs/info" component={InfoMenuPage} />
        <Route exact path="/tabs/lainnya" component={LainnyaMenuPage} />
        <Route exact path="/tabs/akun" component={AkunPage} />
        <Route exact path="/tabs">
          <Redirect to="/tabs/beranda" />
        </Route>
      </IonRouterOutlet>

      <IonTabBar slot="bottom" className="tp-tab-bar">
        <IonTabButton tab="beranda" href="/tabs/beranda" className="tp-tab-button">
          <NavHomeIcon />
          <IonLabel>Beranda</IonLabel>
        </IonTabButton>

        <IonTabButton tab="info" href="/tabs/info" className="tp-tab-button">
          <NavInfoIcon />
          <IonLabel>Info</IonLabel>
        </IonTabButton>

        <IonTabButton tab="lainnya" href="/tabs/lainnya" className="tp-tab-button">
          <NavLainnyaIcon />
          <IonLabel>Lainnya</IonLabel>
        </IonTabButton>

        <IonTabButton tab="akun" href="/tabs/akun" className="tp-tab-button">
          <NavAkunIcon />
          <IonLabel>Akun</IonLabel>
        </IonTabButton>
      </IonTabBar>
    </IonTabs>
  );
};
