package com.moneymatters.user;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;

    /**
     * Creates the user row on first use. The dashboard fires several requests in parallel, so a plain
     * "find, then save" lets two of them insert the same key; the database decides the winner instead.
     */
    @Transactional
    public User ensureUserExists(String clerkUserId, String email) {
        User user = userRepository.findById(clerkUserId).orElseGet(() -> {
            userRepository.insertIfAbsent(clerkUserId, email != null ? email : "");
            return userRepository.findById(clerkUserId).orElseThrow();
        });
        // Clerk only sends an email when the session token is customised, so fill it in once it appears
        if (email != null && !email.isBlank() && !email.equals(user.getEmail())) {
            user.setEmail(email);
        }
        return user;
    }
}
