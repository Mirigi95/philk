import React from 'react';
import './App.css';
import Login from './front/Login';
import { HeartbeatLoader } from "react-spinners";
import { ToastContainer } from 'react-toastify';
import AxiosInterceptor, { ProtectedRoute } from './services/Intercept.jsx';
import AdminDashboard from './dashes/AdminDash';
import { Routes, Route } from 'react-router-dom';
import { NewClient } from './doc/NewClient';
import AdminLayout from './dashes/AdminLayout';
import ClientList from './front/ClienstList';
import useAutoLogout from './Autologout';
import Appointments from './front/Appointments';
import ConsultationForm from './front/Connsultations';
import TreatmentForm from './front/Treatment';
import ConsultationsList from './front/ConsultationList';
import PatientTreatmentHistory from './front/PatientHistory';
import PatientLabTests from './front/PatientLabTest';
import Prescription from './front/Prescription';
import LabResults from './front/LabResults';
import Staff from './front/Staff.jsx';
import NotFound from './NotFound.jsx';
import PharmacyStockPOS from './front/Pos.jsx';
import PharmacyPOS from './front/Pos.jsx';
import PharmacyStock from './front/Pharmacy.jsx';
import PharmacySales from './front/PharmacySales.jsx';
import Signup from './front/JoinUs.jsx';
import Settings from './billing/Settings.jsx';

function AppContent() {
  useAutoLogout(15);
  return (
    <Routes>
      
      <Route path="/login" element={<Login />} />
       <Route path="/onboard" element={<Signup />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<AdminDashboard />}>
          <Route index element={<Appointments />} />
          <Route path="client" element={<NewClient />} />
          <Route path='list' element={<ClientList />} />
          <Route path='appointment' element={<Appointments />} />
          <Route path='consult' element={<ConsultationForm />} />
          <Route path='constlist' element={<ConsultationsList />} />
          <Route path='history' element={<PatientTreatmentHistory />} />
          <Route path='treatment' element={<TreatmentForm />} />
          <Route path='labtest' element={<PatientLabTests />} />
          <Route path='labresult' element={<LabResults />} />
          <Route path='prescription' element={<Prescription />} />
          <Route path='stock' element={<PharmacyStock />}  />
          <Route path='pos' element={<PharmacyPOS />} />
          <Route path='sales' element={<PharmacySales />} />
          <Route path='settings' element={<Settings />} />
          <Route path='staff' element={<Staff />} />
          <Route path='*' element={<NotFound />} />
        </Route>
        <Route path="/dashboard" element={<AdminDashboard />}>
          <Route index element={<Appointments />} />
          <Route path="client" element={<NewClient />} />
          <Route path='list' element={<ClientList />} />
          <Route path='appointment' element={<Appointments />} />
          <Route path='consult' element={<ConsultationForm />} />
          <Route path='constlist' element={<ConsultationsList />} />
          <Route path='history' element={<PatientTreatmentHistory />} />
          <Route path='treatment' element={<TreatmentForm />} />
          <Route path='labtest' element={<PatientLabTests />} />
          <Route path='labresult' element={<LabResults />} />
          <Route path='prescription' element={<Prescription />} />
          <Route path='addStock' element={<PharmacyStockPOS />} />
          <Route path='doctors' element={<Staff />} />
        </Route>
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <AxiosInterceptor>
      <ToastContainer
        position="top-right"
        autoClose={3000}
        theme="colored"
      />
      <AppContent />
      {/* <SpeedInsights /> */}
    </AxiosInterceptor>
  );
}

export default App;