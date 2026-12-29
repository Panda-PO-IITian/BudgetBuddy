package in.budgetbuddy;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface Members extends JpaRepository<Member, UUID> {
    Optional<Member> findByEmail(String email);
}
