package com.moneymatters.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, String> {

    /** Atomic insert-if-absent: safe when several first requests arrive at once. */
    @Modifying
    @Query(value = "INSERT INTO users (clerk_user_id, email, created_at) "
        + "VALUES (:id, :email, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING", nativeQuery = true)
    int insertIfAbsent(@Param("id") String clerkUserId, @Param("email") String email);
}
