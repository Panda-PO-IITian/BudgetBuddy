package in.budgetbuddy;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "app_user")
class Member {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    private String email;
    @Column(name = "display_name")
    private String displayName;
    @Column(name = "password_hash")
    private String passwordHash;

    @Column(name="auth_version") private long version;
    String stamp(){return "IDENTITY_"+id+"_"+version;}

    protected Member() {}

    Member(String email, String name, String hash) {
        this.email = email;
        this.displayName = name;
        this.passwordHash = hash;
    }

    UUID id() { return id; }
    String email() { return email; }
    String displayName() { return displayName; }
    String passwordHash() { return passwordHash; }
}
