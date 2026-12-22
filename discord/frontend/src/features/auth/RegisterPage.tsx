import { useNavigate } from "react-router-dom";
import type { User } from "./LoginPage";
import { useState, type FormEvent } from "react";

interface RegisterPageProps {
  onRegisterSuccess: (user: User) => void;
}

export function RegisterPage({ onRegisterSuccess }: RegisterPageProps) {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (!email.trim() || !username.trim() || password.length < 6) {
      setError("Preencha os campos obrigatorio (senha no minimo 6 caracteres)");
      return;
    }
  }
  return <></>;
}
