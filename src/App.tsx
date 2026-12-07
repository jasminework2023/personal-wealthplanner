import { BrowserRouter, Routes, Route, useNavigate, useParams } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { Home } from "./pages/Home";
import { DashboardFinance } from "./pages/DashboardFinance";
import { TransactionReport } from "./pages/TransactionReport";
import { Transaction } from "./pages/Transaction";
import { MonthlyBudgeting } from "./pages/MonthlyBudgeting";
import { Settings } from "./pages/Settings";
import { DashboardWelcome } from "./pages/DashboardWelcome";
import { FinancialProtection } from "./pages/FinancialProtection";
import { FinancialCalculator, CalculatorDetail } from "./pages/FinancialCalculator";
import { saveFinancialPlan } from "./lib/financialPlans";
import { Goals } from "./pages/Goals";
import { WalletsPage } from "./pages/WalletsPage";
import { AIAssistant } from "./pages/AIAssistant";
import { Guidance } from "./pages/Guidance";
import { Checkup } from "./pages/Checkup";
import { SpouseSharing } from "./pages/SpouseSharing";
import { Calendar } from "./pages/Calendar";
import { Community } from "./pages/Community";
import { Login } from "./pages/Login";

function CalculatorRoute() {
  const navigate = useNavigate();
  const { id } = useParams();

  const saveResult = (result: any) => {
    if (result?.plan) {
      saveFinancialPlan({
        calculatorId: result.id,
        type: result.plan.type,
        name: result.title,
        ...result.plan,
      });
    }
  };

  if (id) {
    return (
      <CalculatorDetail
        id={id}
        onBack={() => navigate("/calculator")}
        onSaveResult={saveResult}
        onNavigate={(action: any) => {
          if (action?.name === "protection") {
            navigate(`/protection?plan=${encodeURIComponent(action.calculatorId || id)}`);
          }
        }}
      />
    );
  }

  return <FinancialCalculator onOpen={(calculatorId) => navigate(`/calculator/${calculatorId}`)} />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard/login" element={<Login />} />
        <Route path="/welcome" element={<DashboardWelcome />} />
        <Route path="/dashboard" element={<DashboardWelcome />} />
        <Route path="/dashboard/welcome" element={<DashboardWelcome />} />
        <Route element={<AppShell />}>
          <Route path="/" element={<Home />} />
          <Route path="/finance" element={<DashboardFinance />} />
          <Route path="/assets" element={<DashboardFinance initialTab="assets" />} />
          <Route path="/debt" element={<DashboardFinance initialTab="debt" />} />
          <Route path="/ai-assistant" element={<AIAssistant />} />
          <Route path="/transactions" element={<TransactionReport />} />
          <Route path="/transaction" element={<Transaction />} />
          <Route path="/wallets" element={<WalletsPage />} />
          <Route path="/budgeting" element={<MonthlyBudgeting />} />
          <Route path="/calculator" element={<CalculatorRoute />} />
          <Route path="/calculator/:id" element={<CalculatorRoute />} />
          <Route path="/protection" element={<FinancialProtection />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/community" element={<Community />} />
          <Route path="/spouse-sharing" element={<SpouseSharing />} />
          <Route path="/guidance" element={<Guidance />} />
          <Route path="/checkup" element={<Checkup />} />
          <Route path="/calendar" element={<Calendar />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
