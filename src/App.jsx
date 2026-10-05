import {Routes,Route,Navigate} from "react-router-dom";
import {AppShell} from "./components/common/AppShell";
import Home from "./pages/Home/Home";
import Departments from "./pages/Departments/Departments";
import Papers from "./pages/Papers/Papers";
import PaperViewer from "./pages/PaperViewer/PaperViewer";
import About from "./pages/About/About";
import Privacy from "./pages/Privacy/Privacy";
import Terms from "./pages/Terms/Terms";
import Contact from "./pages/Contact/Contact";
import Contribute from "./pages/Contribute/Contribute";
import AdminLogin from "./pages/Admin/AdminLogin";
import AdminLayout from "./pages/Admin/AdminLayout";
import {ProfilePage,StatsPage,DrivePage,UploadPage,ReviewPage,PapersPage,DepartmentsPage,AdministratorsPage,AuditPage,SettingsPage} from "./pages/Admin/AdminPages";

export default function App(){
  return <AppShell>
    <Routes>
      <Route path="/" element={<Home/>}/>
      <Route path="/departments" element={<Departments/>}/>
      <Route path="/subjects" element={<Navigate to="/departments" replace/>}/>
      <Route path="/papers" element={<Papers/>}/>
      <Route path="/paper/:id" element={<PaperViewer/>}/>
      <Route path="/contribute" element={<Contribute/>}/>
      <Route path="/years" element={<Navigate to="/papers" replace/>}/>
      <Route path="/about" element={<About/>}/>

      <Route path="/privacy" element={<Privacy/>}/>
      <Route path="/terms" element={<Terms/>}/>
      <Route path="/contact" element={<Contact/>}/>

      <Route path="/admin/login" element={<AdminLogin/>}/>
      <Route path="/admin" element={<AdminLayout/>}>
        <Route index element={<Navigate to="profile" replace/>}/>
        <Route path="profile" element={<ProfilePage/>}/>
        <Route path="stats" element={<StatsPage/>}/>
        <Route path="drive" element={<DrivePage/>}/>
        <Route path="upload" element={<UploadPage/>}/>
        <Route path="review" element={<ReviewPage/>}/>
        <Route path="papers" element={<PapersPage/>}/>
        <Route path="departments" element={<DepartmentsPage/>}/>
        <Route path="administrators" element={<AdministratorsPage/>}/>
        <Route path="audit-log" element={<AuditPage/>}/>
        <Route path="settings" element={<SettingsPage/>}/>
      </Route>

      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  </AppShell>
}
