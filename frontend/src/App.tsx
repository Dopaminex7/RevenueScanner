import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Footer, Header } from "./components/Layout";
import { AnalyzePage } from "./pages/AnalyzePage";
import { HowItWorksPage } from "./pages/HowItWorksPage";
import { LandingPage } from "./pages/LandingPage";
import { ContactPage, PrivacyPage, TermsPage } from "./pages/LegalPages";
import { OpportunityDetailPage } from "./pages/OpportunityDetailPage";
import { ResultsPage } from "./pages/ResultsPage";
import "./styles/global.css";

export default function App() {
  return (
    <BrowserRouter>
      <a className="skip-link" href="#main">
        Saltar al contenido
      </a>
      <Header />
      <main id="main">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/analizar" element={<AnalyzePage />} />
          <Route path="/resultados" element={<ResultsPage />} />
          <Route path="/oportunidad/:id" element={<OpportunityDetailPage />} />
          <Route path="/como-funciona" element={<HowItWorksPage />} />
          <Route path="/privacidad" element={<PrivacyPage />} />
          <Route path="/terminos" element={<TermsPage />} />
          <Route path="/contacto" element={<ContactPage />} />
          <Route path="*" element={<LandingPage />} />
        </Routes>
      </main>
      <Footer />
    </BrowserRouter>
  );
}
