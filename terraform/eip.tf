# Requirement (2): Elastic IP attached to the single EC2 instance
resource "aws_eip" "k3s_eip" {
  instance = aws_instance.k3s_server.id
  domain   = "vpc"

  tags = {
    Name = "library-stuff-k3s-eip"
  }

  depends_on = [aws_internet_gateway.gw]
}
